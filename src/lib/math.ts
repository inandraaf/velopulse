/**
 * Helper presisi angka untuk perhitungan deterministik telemetri & maintenance.
 * Semua perhitungan menggunakan tipe numerik yang aman untuk menghindari
 * masalah presisi floating point di JavaScript.
 */

/**
 * Pembagian aman dengan presisi desimal.
 * Mengembalikan null jika pembagi nol atau terlalu kecil.
 */
export function safeDivide(numerator: number, denominator: number, epsilon = 0.01): number | null {
  if (Math.abs(denominator) <= epsilon) {
    return null;
  }
  return numerator / denominator;
}

/**
 * Hitung ΔTRIP (jarak sesi) dengan guard terhadap reset TRIP.
 * Jika curr < prev, berarti TRIP sudah di-reset ke 0, sehingga jarak
 * sesi yang sebenarnya adalah nilai TRIP saat ini (bukan 0).
 */
export function calculateDeltaTrip(curr: number, prev: number): number {
  if (curr < prev) {
    return Math.max(0, curr);
  }
  return Math.max(0, curr - prev);
}

/**
 * Hitung volume bensin yang terpakai berdasarkan TRIP dan AVG.
 * V_used = TRIP / AVG
 */
export function calculateFuelUsed(tripKm: number, avgKmPerL: number): number {
  if (avgKmPerL <= 0) return 0;
  return tripKm / avgKmPerL;
}

/**
 * Hitung pemakaian liter sesi ini (ΔV).
 */
export function calculateSessionFuel(curr: number, prev: number): number {
  return curr - prev;
}

/**
 * Hitung efisiensi murni sesi (AVG_session).
 * AVG_session = ΔTRIP / ΔV, hanya jika ΔV > 0.01 dan ΔTRIP > 0.
 */
export function calculateSessionAvg(deltaTrip: number, deltaV: number): number | null {
  if (deltaV <= 0.01 || deltaTrip <= 0) {
    return null;
  }
  return deltaTrip / deltaV;
}

/**
 * Hitung estimasi sisa bensin di tangki.
 * V_remaining = max(0, V_tank - V_used_curr)
 */
export function calculateRemainingLiters(tankCapacity: number, usedCurr: number): number {
  return Math.max(0, tankCapacity - usedCurr);
}

/**
 * Hitung estimasi sisa jarak aman.
 * D_remaining = V_remaining × AVG_curr
 */
export function calculateRemainingKm(remainingLiters: number, avgKmPerL: number): number {
  return remainingLiters * avgKmPerL;
}

/**
 * Hitung persentase keausan komponen.
 * wear_percentage = (current_odometer - installed_odometer) / interval_km × 100%
 */
export function calculateWearPercentage(
  currentOdometer: number,
  installedOdometer: number,
  intervalKm: number,
  loadMultiplier: number = 1
): number {
  if (intervalKm <= 0) return 0;
  const wear = ((currentOdometer - installedOdometer) / intervalKm) * 100 * loadMultiplier;
  return Math.max(0, Math.min(1000, wear)); // Cap at 1000% for safety
}

/**
 * Format angka ke 2 desimal untuk tampilan.
 */
export function formatNumber(value: number, decimals: number = 2): string {
  return value.toFixed(decimals);
}

/**
 * Format mata uang IDR.
 */
export function formatIdr(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Bulatkan angka ke presisi yang aman (hindari floating point error).
 */
export function roundPrecision(value: number, precision: number = 2): number {
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}