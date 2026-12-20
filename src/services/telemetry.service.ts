import { db } from "@/db";
import {
  telemetrySnapshots,
  tripCycles,
  vehicles,
} from "@/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import {
  calculateDeltaTrip,
  calculateFuelUsed,
  calculateSessionAvg,
  calculateRemainingLiters,
  calculateRemainingKm,
  roundPrecision,
} from "@/lib/math";

/**
 * Hasil perhitungan telemetri deterministik untuk satu snapshot.
 */
export interface TelemetryCalculation {
  deltaTripKm: number;
  fuelUsedLiters: number;
  sessionAvgKmPerL: number | null;
  estimatedRemainingLiters: number;
  estimatedRemainingKm: number;
}

/**
 * Input untuk ingest telemetry snapshot baru.
 */
export interface IngestTelemetryInput {
  vehicleId: string;
  tripCycleId: string;
  odometerKm: number;
  tripKm: number;
  avgKmPerL: number;
  fuelBars: number;
  source?: string;
  rawInput?: Record<string, unknown>;
  idempotencyKey: string;
}

/**
 * Input untuk perhitungan deterministik satu snapshot telemetri.
 */
export interface TelemetryFieldsInput {
  tripKm: number;
  avgKmPerL: number;
  fuelBars: number;
  prevTripKm: number;
  prevFuelBars: number;
  tankCapacityLiters: number;
  fuelBarsMax: number;
  hasPrevSnapshot: boolean;
}

/**
 * Hitung seluruh field deterministik snapshot telemetri tanpa menyentuh DB.
 * Dipakai oleh ingestTelemetry() dan endpoint bot confirm agar konsisten.
 */
export function computeTelemetryFields(
  input: TelemetryFieldsInput
): TelemetryCalculation {
  const deltaTripKm = calculateDeltaTrip(input.tripKm, input.prevTripKm);
  const fuelUsedLiters = calculateFuelUsed(deltaTripKm, input.avgKmPerL);

  let deltaV = 0;
  if (input.hasPrevSnapshot) {
    const barsMax = input.fuelBarsMax > 0 ? input.fuelBarsMax : 10;
    const litersPerBar = input.tankCapacityLiters / barsMax;
    deltaV = (input.prevFuelBars - input.fuelBars) * litersPerBar;
  }

  const sessionAvgKmPerL = calculateSessionAvg(deltaTripKm, deltaV);
  const estimatedRemainingLiters = calculateRemainingLiters(
    input.tankCapacityLiters,
    fuelUsedLiters
  );
  const estimatedRemainingKm = calculateRemainingKm(
    estimatedRemainingLiters,
    input.avgKmPerL
  );

  return {
    deltaTripKm: roundPrecision(deltaTripKm),
    fuelUsedLiters: roundPrecision(fuelUsedLiters),
    sessionAvgKmPerL: sessionAvgKmPerL ? roundPrecision(sessionAvgKmPerL) : null,
    estimatedRemainingLiters: roundPrecision(estimatedRemainingLiters),
    estimatedRemainingKm: roundPrecision(estimatedRemainingKm),
  };
}

/**
 * Ingest satu snapshot telemetri dengan perhitungan deterministik.
 * - ΔTRIP = curr_trip - prev_trip (guard terhadap reset TRIP)
 * - V_used = ΔTRIP / AVG
 * - AVG_session = ΔTRIP / ΔV (hanya jika ΔV > 0.01 dan ΔTRIP > 0)
 * - V_remaining = max(0, tank_capacity - V_used_cumulative)
 * - D_remaining = V_remaining × AVG_curr
 */
export async function ingestTelemetry(
  input: IngestTelemetryInput
): Promise<{ snapshotId: string; calculation: TelemetryCalculation }> {
  const { vehicleId, tripCycleId, idempotencyKey } = input;

  // Cek idempotency — jika key sudah ada, jangan duplikasi
  const existing = await db
    .select({ id: telemetrySnapshots.id })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.idempotency_key, idempotencyKey))
    .limit(1);

  if (existing.length > 0) {
    return {
      snapshotId: existing[0].id,
      calculation: await getTelemetryCalculation(tripCycleId),
    };
  }

  // Ambil vehicle untuk tank capacity
  const vehicle = await db
    .select({
      tankCapacityLiters: vehicles.tank_capacity_liters,
      fuelBarsMax: vehicles.fuel_bars_max,
    })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1);

  if (vehicle.length === 0) {
    throw new Error(`Vehicle ${vehicleId} not found`);
  }

  const tankCapacity = Number(vehicle[0].tankCapacityLiters);
  const fuelBarsMax = Number(vehicle[0].fuelBarsMax) || 10;

  // Ambil snapshot terbaru untuk trip cycle ini (untuk ΔTRIP dan ΔV)
  const prevSnapshot = await db
    .select({
      tripKm: telemetrySnapshots.trip_km,
      fuelBars: telemetrySnapshots.fuel_bars,
      odometerKm: telemetrySnapshots.odometer_km,
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.trip_cycle_id, tripCycleId))
    .orderBy(desc(telemetrySnapshots.recorded_at))
    .limit(1);

  const calculation = computeTelemetryFields({
    tripKm: input.tripKm,
    avgKmPerL: input.avgKmPerL,
    fuelBars: input.fuelBars,
    prevTripKm: prevSnapshot.length > 0 ? Number(prevSnapshot[0].tripKm) : 0,
    prevFuelBars: prevSnapshot.length > 0 ? prevSnapshot[0].fuelBars : 0,
    tankCapacityLiters: tankCapacity,
    fuelBarsMax,
    hasPrevSnapshot: prevSnapshot.length > 0,
  });

  // Insert snapshot ke database
  const [inserted] = await db
    .insert(telemetrySnapshots)
    .values({
      vehicle_id: vehicleId,
      trip_cycle_id: tripCycleId,
      odometer_km: input.odometerKm.toString(),
      trip_km: input.tripKm.toString(),
      avg_km_per_l: input.avgKmPerL.toString(),
      fuel_bars: input.fuelBars,
      session_distance_km: calculation.deltaTripKm.toString(),
      session_fuel_liters: calculation.fuelUsedLiters.toString(),
      session_avg_km_per_l: calculation.sessionAvgKmPerL ? calculation.sessionAvgKmPerL.toString() : null,
      estimated_remaining_liters: calculation.estimatedRemainingLiters.toString(),
      estimated_remaining_km: calculation.estimatedRemainingKm.toString(),
      source: input.source ?? "web",
      raw_input: input.rawInput,
      idempotency_key: idempotencyKey,
    })
    .returning({ id: telemetrySnapshots.id });

  // Update trip cycle dengan data terbaru
  await db
    .update(tripCycles)
    .set({
      latest_trip_km: input.tripKm.toString(),
      latest_avg_km_per_l: input.avgKmPerL.toString(),
      latest_fuel_bars: input.fuelBars,
    })
    .where(eq(tripCycles.id, tripCycleId));

  return { snapshotId: inserted.id, calculation };
}

/**
 * Ambil perhitungan telemetri terbaru untuk vehicle dan trip cycle tertentu.
 * Digunakan untuk idempotency replay atau re-fetch.
 */
async function getTelemetryCalculation(
  tripCycleId: string
): Promise<TelemetryCalculation> {
  const latest = await db
    .select({
      sessionDistanceKm: telemetrySnapshots.session_distance_km,
      sessionFuelLiters: telemetrySnapshots.session_fuel_liters,
      sessionAvgKmPerL: telemetrySnapshots.session_avg_km_per_l,
      estimatedRemainingLiters: telemetrySnapshots.estimated_remaining_liters,
      estimatedRemainingKm: telemetrySnapshots.estimated_remaining_km,
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.trip_cycle_id, tripCycleId))
    .orderBy(desc(telemetrySnapshots.recorded_at))
    .limit(1);

  if (latest.length === 0) {
    return {
      deltaTripKm: 0,
      fuelUsedLiters: 0,
      sessionAvgKmPerL: null,
      estimatedRemainingLiters: 0,
      estimatedRemainingKm: 0,
    };
  }

  const row = latest[0];
  return {
    deltaTripKm: row.sessionDistanceKm ? Number(row.sessionDistanceKm) : 0,
    fuelUsedLiters: row.sessionFuelLiters ? Number(row.sessionFuelLiters) : 0,
    sessionAvgKmPerL: row.sessionAvgKmPerL
      ? Number(row.sessionAvgKmPerL)
      : null,
    estimatedRemainingLiters: row.estimatedRemainingLiters
      ? Number(row.estimatedRemainingLiters)
      : 0,
    estimatedRemainingKm: row.estimatedRemainingKm
      ? Number(row.estimatedRemainingKm)
      : 0,
  };
}

/**
 * Ambil ringkasan telemetri untuk sebuah vehicle (snapshot terbaru per trip cycle aktif).
 */
export interface VehicleTelemetrySummary {
  vehicleId: string;
  name: string;
  merk: string;
  tipe: string;
  plateNumber: string;
  currentOdometerKm: number;
  latestTripKm: number;
  latestAvgKmPerL: number | null;
  latestFuelBars: number;
  estimatedRemainingLiters: number;
  estimatedRemainingKm: number;
  lastRecordedAt: Date | null;
}

export async function getVehicleTelemetrySummary(
  vehicleId: string
): Promise<VehicleTelemetrySummary | null> {
  const vehicle = await db
    .select({
      name: vehicles.name,
      merk: vehicles.merk,
      tipe: vehicles.tipe,
      plateNumber: vehicles.plate_number,
      currentOdometerKm: vehicles.current_odometer_km,
    })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1);

  if (vehicle.length === 0) {
    return null;
  }

  const latestSnapshot = await db
    .select({
      tripKm: telemetrySnapshots.trip_km,
      avgKmPerL: telemetrySnapshots.avg_km_per_l,
      fuelBars: telemetrySnapshots.fuel_bars,
      estimatedRemainingLiters: telemetrySnapshots.estimated_remaining_liters,
      estimatedRemainingKm: telemetrySnapshots.estimated_remaining_km,
      recordedAt: telemetrySnapshots.recorded_at,
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.vehicle_id, vehicleId))
    .orderBy(desc(telemetrySnapshots.recorded_at))
    .limit(1);

  const tripCycle = await db
    .select({
      latestTripKm: tripCycles.latest_trip_km,
      latestAvgKmPerL: tripCycles.latest_avg_km_per_l,
      latestFuelBars: tripCycles.latest_fuel_bars,
    })
    .from(tripCycles)
    .where(eq(tripCycles.vehicle_id, vehicleId))
    .orderBy(desc(tripCycles.started_at))
    .limit(1);

  return {
    vehicleId,
    name: vehicle[0].name,
    merk: vehicle[0].merk,
    tipe: vehicle[0].tipe,
    plateNumber: vehicle[0].plateNumber,
    currentOdometerKm: Number(vehicle[0].currentOdometerKm),
    latestTripKm: tripCycle.length > 0 ? Number(tripCycle[0].latestTripKm) : 0,
    latestAvgKmPerL:
      tripCycle.length > 0 && tripCycle[0].latestAvgKmPerL
        ? Number(tripCycle[0].latestAvgKmPerL)
        : null,
    latestFuelBars: tripCycle.length > 0 ? tripCycle[0].latestFuelBars ?? 0 : 0,
    estimatedRemainingLiters: latestSnapshot.length > 0
      ? Number(latestSnapshot[0].estimatedRemainingLiters)
      : 0,
    estimatedRemainingKm: latestSnapshot.length > 0
      ? Number(latestSnapshot[0].estimatedRemainingKm)
      : 0,
    lastRecordedAt: latestSnapshot.length > 0 ? latestSnapshot[0].recordedAt : null,
  };
}

/**
 * Ambil riwayat telemetry snapshots untuk vehicle.
 */
export interface TelemetryHistoryItem {
  id: string;
  recordedAt: Date;
  odometerKm: number;
  tripKm: number;
  avgKmPerL: number;
  fuelBars: number;
  sessionDistanceKm: number;
  sessionFuelLiters: number;
  sessionAvgKmPerL: number | null;
  estimatedRemainingLiters: number;
  estimatedRemainingKm: number;
}

export async function getTelemetryHistory(
  vehicleId: string,
  limit: number = 50
): Promise<TelemetryHistoryItem[]> {
  const rows = await db
    .select({
      id: telemetrySnapshots.id,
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
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.vehicle_id, vehicleId))
    .orderBy(desc(telemetrySnapshots.recorded_at))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    recordedAt: row.recordedAt,
    odometerKm: Number(row.odometerKm),
    tripKm: Number(row.tripKm),
    avgKmPerL: Number(row.avgKmPerL),
    fuelBars: row.fuelBars,
    sessionDistanceKm: row.sessionDistanceKm ? Number(row.sessionDistanceKm) : 0,
    sessionFuelLiters: row.sessionFuelLiters ? Number(row.sessionFuelLiters) : 0,
    sessionAvgKmPerL: row.sessionAvgKmPerL ? Number(row.sessionAvgKmPerL) : null,
    estimatedRemainingLiters: row.estimatedRemainingLiters
      ? Number(row.estimatedRemainingLiters)
      : 0,
    estimatedRemainingKm: row.estimatedRemainingKm
      ? Number(row.estimatedRemainingKm)
      : 0,
  }));
}