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
  ledgerEntryId?: string;
  alreadySynced?: boolean;
}

/**
 * Tunggu sejumlah milidetik (digunakan untuk backoff antar retry).
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Hasil sinkronisasi batch untuk satu item.
 */
export interface BatchSyncItemResult {
  id: string;
  entityType: "fuel_log" | "maintenance_log";
  success: boolean;
  error?: string;
}

/**
 * Proses semua item pending/failed sync secara batch (parallel dengan batas concurrency).
 * Digunakan oleh cron job & tombol Sync. Lebih cepat dari sequential loop.
 *
 * @param concurrency - Maksimal jumlah sinkronisasi paralel (default 5)
 */
export async function processPendingSyncBatch(
  concurrency: number = 5
): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  errors: string[];
  results: BatchSyncItemResult[];
}> {
  const pending = await getPendingSyncItems();
  const results: BatchSyncItemResult[] = [];
  let succeeded = 0;
  let failed = 0;
  const errors: string[] = [];

  // Proses dalam batch dengan batas concurrency
  for (let i = 0; i < pending.length; i += concurrency) {
    const batch = pending.slice(i, i + concurrency);
    const batchResults = await Promise.allSettled(
      batch.map(async (item) => {
        const result =
          item.entityType === "fuel_log"
            ? await syncFuelLogToChiflow(item.id)
            : await syncMaintenanceLogToChiflow(item.id);

        return {
          id: item.id,
          entityType: item.entityType,
          success: result.success,
          error: result.error,
        };
      })
    );

    for (const batchResult of batchResults) {
      if (batchResult.status === "fulfilled") {
        const itemResult = batchResult.value;
        results.push(itemResult);
        if (itemResult.success) {
          succeeded++;
        } else {
          failed++;
          errors.push(`${itemResult.entityType}:${itemResult.id} - ${itemResult.error}`);
        }
      } else {
        // Promise rejected (unexpected error)
        failed++;
        errors.push(`unexpected error: ${batchResult.reason}`);
      }
    }
  }

  return {
    processed: pending.length,
    succeeded,
    failed,
    errors,
    results,
  };
}

/**
 * State circuit breaker per instance Chiflow API.
 * Mencegah cascade failure saat Chiflow down lama.
 */
interface CircuitBreakerState {
  failures: number;
  lastFailure: Date | null;
  state: "closed" | "open" | "half-open";
}

const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_COOLDOWN_MS = 30_000; // 30 detik sebelum coba lagi

const circuitBreaker: CircuitBreakerState = {
  failures: 0,
  lastFailure: null,
  state: "closed",
};

/**
 * Cek apakah circuit breaker membuka (open) atau setengah terbuka (half-open).
 * Jika open dan cooldown belum lewat, tolak request segera.
 */
function circuitBreakerAllow(): boolean {
  const now = new Date();

  if (circuitBreaker.state === "open") {
    if (
      circuitBreaker.lastFailure &&
      now.getTime() - circuitBreaker.lastFailure.getTime() >= CIRCUIT_BREAKER_COOLDOWN_MS
    ) {
      circuitBreaker.state = "half-open";
      return true;
    }
    return false;
  }

  return true;
}

/**
 * Catat kegagalan ke circuit breaker.
 */
function circuitBreakerRecordFailure(): void {
  circuitBreaker.failures++;
  circuitBreaker.lastFailure = new Date();

  if (circuitBreaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
    circuitBreaker.state = "open";
  }
}

/**
 * Catat sukses ke circuit breaker (reset state).
 */
function circuitBreakerRecordSuccess(): void {
  circuitBreaker.failures = 0;
  circuitBreaker.lastFailure = null;
  circuitBreaker.state = "closed";
}

/**
 * Reset circuit breaker state (digunakan untuk testing).
 */
export function resetCircuitBreaker(): void {
  circuitBreaker.failures = 0;
  circuitBreaker.lastFailure = null;
  circuitBreaker.state = "closed";
}

/**
 * Kirim payload expense ke Chiflow API dengan retry otomatis.
 *
 * @param payload - Payload expense
 * @param maxRetries - Maksimal percobaan ulang setelah gagal (default 3)
 * @param baseDelayMs - Jeda awal antar percobaan dalam ms (default 1000)
 */
export async function sendToChiflow(
  payload: ChiflowExpensePayload,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<ChiflowSyncResult> {
  const baseUrl = process.env.CHIFLOW_API_BASE_URL;
  const apiKey = process.env.CHIFLOW_API_KEY;

  if (!baseUrl || !apiKey) {
    return {
      success: false,
      error: "Chiflow API credentials not configured",
    };
  }

  // Circuit breaker: tolak jika Chiflow sedang down (open state)
  if (!circuitBreakerAllow()) {
    return {
      success: false,
      statusCode: undefined,
      error: "Chiflow circuit breaker is open (service temporarily unavailable)",
    };
  }

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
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
        lastError = `Chiflow API returned ${response.status}: ${errorText}`;
        circuitBreakerRecordFailure();

        // Jika 4xx (kecuali 429), tidak perlu retry karena kemungkinan tidak akan berhasil
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          return {
            success: false,
            statusCode: response.status,
            error: lastError as string,
          };
        }

        // Jika ini percobaan terakhir, hentikan
        if (attempt === maxRetries) {
          return {
            success: false,
            statusCode: response.status,
            error: lastError as string,
          };
        }

        // Tunggu sebelum retry dengan backoff eksponensial
        await delay(baseDelayMs * Math.pow(2, attempt));
        continue;
      }

      const responseData = (await response.json().catch(() => null)) as
        | { ledger_entry_id?: string; already_synced?: boolean; remaining_balance_idr?: number; safe_to_spend_idr?: number }
        | null;

      circuitBreakerRecordSuccess();

      return {
        success: true,
        statusCode: response.status,
        response: responseData,
        ledgerEntryId: responseData?.ledger_entry_id ?? undefined,
        alreadySynced: responseData?.already_synced ?? false,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Unknown error";
      circuitBreakerRecordFailure();

      // Jika ini percobaan terakhir, hentikan
      if (attempt === maxRetries) {
        return {
          success: false,
          statusCode: undefined,
          error: lastError as string,
        };
      }

      await delay(baseDelayMs * Math.pow(2, attempt));
    }
  }

  return {
    success: false,
    statusCode: undefined,
    error: lastError instanceof Error ? lastError.message : String(lastError),
  };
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
