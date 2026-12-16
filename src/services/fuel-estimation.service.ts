import { db } from "@/db";
import {
  vehicles,
  telemetrySnapshots,
  fuelLogs,
  tripCycles,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";

/**
 * Hasil estimasi BBM adaptif untuk satu titik pengukuran.
 */
export interface FuelEstimationResult {
  /** Estimasi sisa liter bensin di tangki saat ini */
  estimatedRemainingLiters: number;
  /** Estimasi sisa jarak yang dapat ditempuh (km) */
  estimatedRemainingKm: number;
  /** Level tangki dalam persen (0-100) */
  tankPercentage: number;
  /** Indikator apakah estimasi berdasarkan bar drop (checkpoint) */
  isBarCheckpoint: boolean;
  /** Selisih TRIP antar perpindahan bar terakhir (km) */
  tripSinceLastBarDrop: number | null;
  /** Indikator efisiensi: true jika boros dibanding sesi sebelumnya */
  isLessEfficient: boolean | null;
}

/**
 * Konfigurasi estimasi BBM per kendaraan.
 */
interface VehicleFuelConfig {
  id: string;
  tankCapacityLiters: number;
  fuelBarsMax: number;
  litersPerBar: number;
}

/**
 * Ambil konfigurasi BBM kendaraan dari database.
 */
async function getVehicleFuelConfig(vehicleId: string): Promise<VehicleFuelConfig | null> {
  const row = await db
    .select({
      id: vehicles.id,
      tankCapacityLiters: vehicles.tank_capacity_liters,
      fuelBarsMax: vehicles.fuel_bars_max,
    })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1);

  if (row.length === 0) return null;

  const v = row[0];
  const tankCapacity = Number(v.tankCapacityLiters);
  const barsMax = Number(v.fuelBarsMax) || 10;

  return {
    id: v.id,
    tankCapacityLiters: tankCapacity,
    fuelBarsMax: barsMax,
    litersPerBar: tankCapacity / barsMax,
  };
}

/**
 * Ambil snapshot telemetri terbaru untuk trip cycle tertentu.
 */
async function getLatestSnapshot(tripCycleId: string) {
  const rows = await db
    .select({
      tripKm: telemetrySnapshots.trip_km,
      fuelBars: telemetrySnapshots.fuel_bars,
      avgKmPerL: telemetrySnapshots.avg_km_per_l,
      estimatedRemainingLiters: telemetrySnapshots.estimated_remaining_liters,
      estimatedRemainingKm: telemetrySnapshots.estimated_remaining_km,
      recordedAt: telemetrySnapshots.recorded_at,
    })
    .from(telemetrySnapshots)
    .where(eq(telemetrySnapshots.trip_cycle_id, tripCycleId))
    .orderBy(desc(telemetrySnapshots.recorded_at))
    .limit(1);

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Ambil fuel log terbaru untuk vehicle (untuk deteksi isi ulang tangki).
 */
async function getLatestFuelLog(vehicleId: string) {
  const rows = await db
    .select({
      id: fuelLogs.id,
      liters: fuelLogs.liters,
      isFullTank: fuelLogs.is_full_tank,
      filledAt: fuelLogs.filled_at,
      odometerKm: fuelLogs.odometer_km,
    })
    .from(fuelLogs)
    .where(eq(fuelLogs.vehicle_id, vehicleId))
    .orderBy(desc(fuelLogs.filled_at))
    .limit(1);

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Hitung estimasi BBM adaptif berdasarkan pola fluktuatif:
 *
 * 1. Saat bar turun (prev_bars > curr_bars): gunakan sebagai checkpoint.
 *    Clamp sisa tangki ke kisaran bar tersebut, hitung jarak tersisa dari
 *    estimasi_sisa_liter * AVG_terkini.
 * 2. Saat bar sama: jangan paksa update level tangki, cukup track ΔTRIP dan AVG.
 * 3. Saat ada fuel log: full tank = reset ke kapasitas penuh; partial fill =
 *    tambahkan ke estimasi sebelumnya (dibatasi kapasitas maks).
 */
export async function estimateFuel(
  vehicleId: string,
  tripCycleId: string,
  currentBars: number,
  currentTripKm: number,
  currentAvgKmPerL: number
): Promise<FuelEstimationResult | null> {
  const config = await getVehicleFuelConfig(vehicleId);
  if (!config) return null;

  const latestSnapshot = await getLatestSnapshot(tripCycleId);
  const latestFuelLog = await getLatestFuelLog(vehicleId);

  // Default: asumsi tangki penuh di awal siklus
  let estimatedLiters = config.tankCapacityLiters;
  let isBarCheckpoint = false;
  let tripSinceLastBarDrop: number | null = null;
  let isLessEfficient: boolean | null = null;

  // --- Logika 3: Fuel log sebagai baseline ---
  if (latestFuelLog) {
    const logLiters = Number(latestFuelLog.liters);
    if (latestFuelLog.isFullTank) {
      // Full tank: reset baseline ke kapasitas penuh
      estimatedLiters = config.tankCapacityLiters;
    } else {
      // Partial fill: tambahkan ke estimasi sebelumnya, capped di kapasitas maks
      estimatedLiters = Math.min(
        config.tankCapacityLiters,
        estimatedLiters + logLiters
      );
    }
  }

  // --- Logika 1 & 2: Deteksi bar drop sebagai checkpoint ---
  if (latestSnapshot) {
    const prevBars = Number(latestSnapshot.fuelBars);
    const prevTripKm = Number(latestSnapshot.tripKm);
    const prevAvgKmPerL = Number(latestSnapshot.avgKmPerL);
    const prevEstimatedLiters = Number(
      latestSnapshot.estimatedRemainingLiters || 0
    );

    if (currentBars < prevBars) {
      // Bar turun → checkpoint: clamp sisa tangki ke kisaran bar saat ini
      // Bar N berarti sisa antara (N-1) * litersPerBar dan N * litersPerBar
      // Gunakan titik tengah kisaran sebagai estimasi konservatif
      const barLowerBound = Math.max(0, currentBars - 1) * config.litersPerBar;
      const barUpperBound = currentBars * config.litersPerBar;
      estimatedLiters = (barLowerBound + barUpperBound) / 2;
      isBarCheckpoint = true;

      // Hitung TRIP sejak bar terakhir turun
      tripSinceLastBarDrop = currentTripKm - prevTripKm;

      // Bandingkan efisiensi: jika AVG turam dibanding sebelumnya
      if (prevAvgKmPerL > 0 && currentAvgKmPerL > 0) {
        isLessEfficient = currentAvgKmPerL < prevAvgKmPerL * 0.9; // >10% penurunan
      }
    } else if (currentBars === prevBars) {
      // Bar sama: jangan paksa update, gunakan estimasi sebelumnya
      estimatedLiters = prevEstimatedLiters;
      tripSinceLastBarDrop = currentTripKm - prevTripKm;
    } else {
      // Bar naik (aneh, mungkin ada isi ulang yang tidak tercatat)
      // Gunakan estimasi dari fuel log atau pertahankan
      estimatedLiters = prevEstimatedLiters;
    }
  }

  // Pastikan estimasi dalam range valid
  estimatedLiters = Math.max(0, Math.min(config.tankCapacityLiters, estimatedLiters));

  // Hitung jarak tersisa
  const estimatedKm = estimatedLiters * currentAvgKmPerL;
  const tankPercentage = (estimatedLiters / config.tankCapacityLiters) * 100;

  return {
    estimatedRemainingLiters: Math.round(estimatedLiters * 100) / 100,
    estimatedRemainingKm: Math.round(estimatedKm * 100) / 100,
    tankPercentage: Math.round(tankPercentage * 100) / 100,
    isBarCheckpoint,
    tripSinceLastBarDrop,
    isLessEfficient,
  };
}

/**
 * Hitung estimasi BBM untuk vehicle dengan trip cycle aktif terbaru.
 * Digunakan untuk menampilkan di dashboard.
 */
export async function getFuelEstimationForVehicle(
  vehicleId: string
): Promise<FuelEstimationResult | null> {
  const tripCycle = await db
    .select({
      id: tripCycles.id,
      latestTripKm: tripCycles.latest_trip_km,
      latestAvgKmPerL: tripCycles.latest_avg_km_per_l,
      latestFuelBars: tripCycles.latest_fuel_bars,
    })
    .from(tripCycles)
    .where(eq(tripCycles.vehicle_id, vehicleId))
    .orderBy(desc(tripCycles.started_at))
    .limit(1);

  if (tripCycle.length === 0) return null;

  const tc = tripCycle[0];
  return estimateFuel(
    vehicleId,
    tc.id,
    tc.latestFuelBars ?? 0,
    Number(tc.latestTripKm) || 0,
    tc.latestAvgKmPerL ? Number(tc.latestAvgKmPerL) : 0
  );
}
