import { db } from "@/db";
import {
  telemetrySnapshots,
  fuelLogs,
  maintenanceLogs,
  vehicles,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";

const CHIFLOW_API_BASE_URL = process.env.CHIFLOW_API_BASE_URL;
const CHIFLOW_API_KEY = process.env.CHIFLOW_API_KEY;

/**
 * Payload yang dikirim ke Chiflow untuk sinkronisasi data.
 */
export interface ChiflowPayload {
  entity_type: "telemetry" | "fuel_log" | "maintenance_log";
  entity_id: string;
  vehicle_id: string;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Hasil sinkronisasi ke Chiflow.
 */
export interface ChiflowSyncResult {
  success: boolean;
  statusCode?: number;
  error?: string;
}

/**
 * Kirim payload ke Chiflow API.
 */
export async function sendToChiflow(
  payload: ChiflowPayload
): Promise<ChiflowSyncResult> {
  if (!CHIFLOW_API_BASE_URL || !CHIFLOW_API_KEY) {
    return {
      success: false,
      error: "Chiflow API credentials not configured",
    };
  }

  try {
    const response = await fetch(`${CHIFLOW_API_BASE_URL}/v1/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${CHIFLOW_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: `Chiflow API returned ${response.status}`,
      };
    }

    return { success: true, statusCode: response.status };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Sinkronkan telemetry snapshot ke Chiflow dan update status di database.
 */
export async function syncTelemetryToChiflow(
  snapshotId: string
): Promise<ChiflowSyncResult> {
  const snapshot = await db
    .select({
      id: telemetrySnapshots.id,
      vehicleId: telemetrySnapshots.vehicle_id,
      tripCycleId: telemetrySnapshots.trip_cycle_id,
      recordedAt: telemetrySnapshots.recorded_at,
      odometerKm: telemetrySnapshots.odometer_km,
      tripKm: telemetrySnapshots.trip_km,
      avgKmPerL: telemetrySnapshots.avg_km_per_l,
      fuelBars: telemetrySnapshots.fuel_bars,
      sessionDistanceKm: telemetrySnapshots.session_distance_km,
      sessionFuelLiters: telemetrySnapshots.session_fuel_liters,
      sessionAvgKmPerL: telemetrySnapshots.session_avg_km_per_l,
      estimatedRemainingLiters: telemetrySnapshots.estimated_remaining_liters,
      estimatedRemainingKm: telemetrySnapshots.estimated_remaining_km,
      source: telemetrySnapshots.source,
      rawInput: telemetrySnapshots.raw_input,
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.id, snapshotId))
    .limit(1);

  if (snapshot.length === 0) {
    return { success: false, error: "Snapshot not found" };
  }

  const row = snapshot[0];
  const payload: ChiflowPayload = {
    entity_type: "telemetry",
    entity_id: row.id,
    vehicle_id: row.vehicleId,
    timestamp: row.recordedAt.toISOString(),
    data: {
      trip_cycle_id: row.tripCycleId,
      odometer_km: row.odometerKm,
      trip_km: row.tripKm,
      avg_km_per_l: row.avgKmPerL,
      fuel_bars: row.fuelBars,
      session_distance_km: row.sessionDistanceKm,
      session_fuel_liters: row.sessionFuelLiters,
      session_avg_km_per_l: row.sessionAvgKmPerL,
      estimated_remaining_liters: row.estimatedRemainingLiters,
      estimated_remaining_km: row.estimatedRemainingKm,
      source: row.source,
      raw_input: row.rawInput,
    },
  };

  const result = await sendToChiflow(payload);

  // Update sync status di database
  await db
    .update(telemetrySnapshots)
    .set({
      // Note: chiflow_sync_status not on telemetrySnapshots schema,
      // but we track via raw_input or separate mechanism
    })
    .where(eq(telemetrySnapshots.id, snapshotId));

  return result;
}

/**
 * Sinkronkan fuel log ke Chiflow.
 */
export async function syncFuelLogToChiflow(
  fuelLogId: string
): Promise<ChiflowSyncResult> {
  const log = await db
    .select({
      id: fuelLogs.id,
      vehicleId: fuelLogs.vehicle_id,
      tripCycleId: fuelLogs.trip_cycle_id,
      filledAt: fuelLogs.filled_at,
      odometerKm: fuelLogs.odometer_km,
      liters: fuelLogs.liters,
      pricePerLiterIdr: fuelLogs.price_per_liter_idr,
      totalCostIdr: fuelLogs.total_cost_idr,
      isFullTank: fuelLogs.is_full_tank,
      chiflowSyncStatus: fuelLogs.chiflow_sync_status,
    })
    .from(fuelLogs)
    .where(eq(fuelLogs.id, fuelLogId))
    .limit(1);

  if (log.length === 0) {
    return { success: false, error: "Fuel log not found" };
  }

  const row = log[0];
  const payload: ChiflowPayload = {
    entity_type: "fuel_log",
    entity_id: row.id,
    vehicle_id: row.vehicleId,
    timestamp: row.filledAt.toISOString(),
    data: {
      trip_cycle_id: row.tripCycleId,
      odometer_km: row.odometerKm,
      liters: row.liters,
      price_per_liter_idr: row.pricePerLiterIdr,
      total_cost_idr: row.totalCostIdr,
      is_full_tank: row.isFullTank,
    },
  };

  const result = await sendToChiflow(payload);

  if (result.success) {
    await db
      .update(fuelLogs)
      .set({ chiflow_sync_status: "synced" })
      .where(eq(fuelLogs.id, fuelLogId));
  } else {
    await db
      .update(fuelLogs)
      .set({ chiflow_sync_status: "failed" })
      .where(eq(fuelLogs.id, fuelLogId));
  }

  return result;
}

/**
 * Sinkronkan maintenance log ke Chiflow.
 */
export async function syncMaintenanceLogToChiflow(
  maintenanceLogId: string
): Promise<ChiflowSyncResult> {
  const log = await db
    .select({
      id: maintenanceLogs.id,
      vehicleId: maintenanceLogs.vehicle_id,
      servicedAt: maintenanceLogs.serviced_at,
      odometerKm: maintenanceLogs.odometer_km,
      workshopName: maintenanceLogs.workshop_name,
      totalCostIdr: maintenanceLogs.total_cost_idr,
      notes: maintenanceLogs.notes,
      chiflowSyncStatus: maintenanceLogs.chiflow_sync_status,
    })
    .from(maintenanceLogs)
    .where(eq(maintenanceLogs.id, maintenanceLogId))
    .limit(1);

  if (log.length === 0) {
    return { success: false, error: "Maintenance log not found" };
  }

  const row = log[0];
  const payload: ChiflowPayload = {
    entity_type: "maintenance_log",
    entity_id: row.id,
    vehicle_id: row.vehicleId,
    timestamp: row.servicedAt.toISOString(),
    data: {
      odometer_km: row.odometerKm,
      workshop_name: row.workshopName,
      total_cost_idr: row.totalCostIdr,
      notes: row.notes,
    },
  };

  const result = await sendToChiflow(payload);

  if (result.success) {
    await db
      .update(maintenanceLogs)
      .set({ chiflow_sync_status: "synced" })
      .where(eq(maintenanceLogs.id, maintenanceLogId));
  } else {
    await db
      .update(maintenanceLogs)
      .set({ chiflow_sync_status: "failed" })
      .where(eq(maintenanceLogs.id, maintenanceLogId));
  }

  return result;
}

/**
 * Ambil semua entitas yang belum sinkron (status pending) untuk diproses cron.
 */
export interface PendingSyncItem {
  id: string;
  entityType: "telemetry" | "fuel_log" | "maintenance_log";
  vehicleId: string;
}

export async function getPendingSyncItems(): Promise<PendingSyncItem[]> {
  const pendingFuelLogs = await db
    .select({
      id: fuelLogs.id,
      vehicleId: fuelLogs.vehicle_id,
    })
    .from(fuelLogs)
    .where(eq(fuelLogs.chiflow_sync_status, "pending"));

  const pendingMaintenanceLogs = await db
    .select({
      id: maintenanceLogs.id,
      vehicleId: maintenanceLogs.vehicle_id,
    })
    .from(maintenanceLogs)
    .where(eq(maintenanceLogs.chiflow_sync_status, "pending"));

  const items: PendingSyncItem[] = [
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

  return items;
}

/**
 * Proses semua item pending sync (digunakan oleh cron job).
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
    let result: ChiflowSyncResult;

    if (item.entityType === "fuel_log") {
      result = await syncFuelLogToChiflow(item.id);
    } else {
      result = await syncMaintenanceLogToChiflow(item.id);
    }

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

/**
 * Ambil vehicle dengan chiflow_account_id untuk mapping.
 */
export async function getVehicleChiflowMapping(
  vehicleId: string
): Promise<{ chiflowAccountId: string | null } | null> {
  const vehicle = await db
    .select({ chiflowAccountId: vehicles.chiflow_account_id })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1);

  if (vehicle.length === 0) {
    return null;
  }

  return { chiflowAccountId: vehicle[0].chiflowAccountId };
}