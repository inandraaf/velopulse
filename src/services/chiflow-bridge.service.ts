import { db } from "@/db";
import { fuelLogs, maintenanceLogs } from "@/db/schema";
import { eq, inArray, gt, and } from "drizzle-orm";

/**
 * Payload expense yang dikirim ke Chiflow (`POST /api/v1/bot/ingest`).
 * Sama persis dengan payload di `bot/draft/[id]/confirm/route.ts`.
 */
export interface ChiflowExpensePayload {
  idempotency_key: string;
  source: "velopulse";
  type: "expense";
  amount_idr: number;
  category: "fuel" | "maintenance";
  occurred_at: string;
  notes?: string;
}

/**
 * Hasil sinkronisasi ke Chiflow.
 */
export interface ChiflowSyncResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  response?: unknown;
}

/**
 * Kirim payload expense ke Chiflow API.
 */
export async function sendToChiflow(
  payload: ChiflowExpensePayload
): Promise<ChiflowSyncResult> {
  const baseUrl = process.env.CHIFLOW_API_BASE_URL;
  const apiKey = process.env.CHIFLOW_API_KEY;

  if (!baseUrl || !apiKey) {
    return {
      success: false,
      error: "Chiflow API credentials not configured",
    };
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/bot/ingest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        statusCode: response.status,
        error: `Chiflow API returned ${response.status}: ${errorText}`,
      };
    }

    const responseData = await response.json().catch(() => null);
    return { success: true, statusCode: response.status, response: responseData };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Sinkronkan satu fuel log ke Chiflow dan update status di database.
 */
export async function syncFuelLogToChiflow(
  fuelLogId: string
): Promise<ChiflowSyncResult> {
  const log = await db
    .select({
      id: fuelLogs.id,
      filledAt: fuelLogs.filled_at,
      totalCostIdr: fuelLogs.total_cost_idr,
      fuelType: fuelLogs.fuel_type,
      idempotencyKey: fuelLogs.idempotency_key,
    })
    .from(fuelLogs)
    .where(eq(fuelLogs.id, fuelLogId))
    .limit(1);

  if (log.length === 0) {
    return { success: false, error: "Fuel log not found" };
  }

  const row = log[0];
  const amountIdr = Number(row.totalCostIdr);

  if (amountIdr <= 0) {
    return { success: false, error: "Amount is 0 or not provided" };
  }

  const result = await sendToChiflow({
    idempotency_key: row.idempotencyKey,
    source: "velopulse",
    type: "expense",
    amount_idr: amountIdr,
    category: "fuel",
    occurred_at: row.filledAt.toISOString(),
    notes: row.fuelType ? `BBM: ${row.fuelType}` : undefined,
  });

  await db
    .update(fuelLogs)
    .set({ chiflow_sync_status: result.success ? "synced" : "failed" })
    .where(eq(fuelLogs.id, fuelLogId));

  return result;
}

/**
 * Sinkronkan satu maintenance log ke Chiflow dan update status di database.
 */
export async function syncMaintenanceLogToChiflow(
  maintenanceLogId: string
): Promise<ChiflowSyncResult> {
  const log = await db
    .select({
      id: maintenanceLogs.id,
      servicedAt: maintenanceLogs.serviced_at,
      totalCostIdr: maintenanceLogs.total_cost_idr,
      workshopName: maintenanceLogs.workshop_name,
      notes: maintenanceLogs.notes,
      idempotencyKey: maintenanceLogs.idempotency_key,
    })
    .from(maintenanceLogs)
    .where(eq(maintenanceLogs.id, maintenanceLogId))
    .limit(1);

  if (log.length === 0) {
    return { success: false, error: "Maintenance log not found" };
  }

  const row = log[0];
  const amountIdr = Number(row.totalCostIdr);

  if (amountIdr <= 0) {
    return { success: false, error: "Amount is 0 or not provided" };
  }

  const result = await sendToChiflow({
    idempotency_key: row.idempotencyKey,
    source: "velopulse",
    type: "expense",
    amount_idr: amountIdr,
    category: "maintenance",
    occurred_at: row.servicedAt.toISOString(),
    notes: row.notes ?? `Servis: ${row.workshopName}`,
  });

  await db
    .update(maintenanceLogs)
    .set({ chiflow_sync_status: result.success ? "synced" : "failed" })
    .where(eq(maintenanceLogs.id, maintenanceLogId));

  return result;
}

/**
 * Ambil semua entitas yang belum sinkron (pending / failed) dengan amount > 0.
 */
export interface PendingSyncItem {
  id: string;
  entityType: "fuel_log" | "maintenance_log";
  vehicleId: string;
}

export async function getPendingSyncItems(): Promise<PendingSyncItem[]> {
  const pendingFuelLogs = await db
    .select({
      id: fuelLogs.id,
      vehicleId: fuelLogs.vehicle_id,
    })
    .from(fuelLogs)
    .where(
      and(
        inArray(fuelLogs.chiflow_sync_status, ["pending", "failed"]),
        gt(fuelLogs.total_cost_idr, "0")
      )
    );

  const pendingMaintenanceLogs = await db
    .select({
      id: maintenanceLogs.id,
      vehicleId: maintenanceLogs.vehicle_id,
    })
    .from(maintenanceLogs)
    .where(
      and(
        inArray(maintenanceLogs.chiflow_sync_status, ["pending", "failed"]),
        gt(maintenanceLogs.total_cost_idr, "0")
      )
    );

  return [
    ...pendingFuelLogs.map((item) => ({
      id: item.id,
      entityType: "fuel_log" as const,
      vehicleId: item.vehicleId,
    })),
    ...pendingMaintenanceLogs.map((item) => ({
      id: item.id,
      entityType: "maintenance_log" as const,
      vehicleId: item.vehicleId,
    })),
  ];
}

/**
 * Proses semua item pending/failed sync (digunakan oleh cron job & tombol Sync).
 */
export async function processPendingSync(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  errors: string[];
}> {
  const pending = await getPendingSyncItems();
  let succeeded = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const item of pending) {
    const result =
      item.entityType === "fuel_log"
        ? await syncFuelLogToChiflow(item.id)
        : await syncMaintenanceLogToChiflow(item.id);

    if (result.success) {
      succeeded++;
    } else {
      failed++;
      errors.push(`${item.entityType}:${item.id} - ${result.error}`);
    }
  }

  return {
    processed: pending.length,
    succeeded,
    failed,
    errors,
  };
}
