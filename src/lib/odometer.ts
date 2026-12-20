/**
 * Resolusi odometer TOTAL secara deterministik dari input TRIP atau TOTAL.
 *
 * Aturan:
 * - Jika `odometerKm` > 0 dikirim, nilainya dipakai sebagai nilai exact dan
 *   menjadi anchor baru.
 * - Jika hanya `tripKm` yang dikirim, TOTAL diestimasi dari anchor terakhir:
 *   - TRIP reset (flag eksplisit atau `tripKm < previousTripKm`) → Δ = tripKm
 *   - Normal → Δ = tripKm - previousTripKm
 * - Jika tidak ada keduanya, TOTAL tetap di anchor terakhir.
 */

export interface ResolveOdometerInput {
  /** Pembacaan odometer TOTAL langsung dari input (opsional). */
  odometerKm?: number | null;
  /** Pembacaan TRIP saat ini (opsional). */
  tripKm?: number | null;
  /** Pembacaan TRIP pada snapshot sebelumnya (opsional). */
  previousTripKm?: number | null;
  /** Odometer TOTAL terakhir yang diketahui (anchor). */
  lastAnchorOdometerKm?: number | null;
  /** Flag eksplisit bahwa TRIP sudah di-reset. */
  isTripReset?: boolean;
}

export interface ResolveOdometerResult {
  /** Odometer TOTAL hasil resolusi. */
  estimatedOdometerKm: number;
  /** Jarak yang ditempuh sejak pembacaan sebelumnya. */
  deltaKm: number;
  /** True jika reset TRIP terdeteksi. */
  tripResetDetected: boolean;
  /** True jika nilai berasal dari pembacaan TOTAL langsung. */
  isExact: boolean;
  /** Anchor odometer baru yang harus disimpan. */
  newAnchorOdometerKm: number;
}

function toFiniteNumber(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function resolveOdometer(input: ResolveOdometerInput): ResolveOdometerResult {
  const anchor = Math.max(0, toFiniteNumber(input.lastAnchorOdometerKm) ?? 0);
  const exactOdometer = toFiniteNumber(input.odometerKm);
  const currentTrip = toFiniteNumber(input.tripKm);

  // 1. Pembacaan TOTAL langsung → nilai exact + anchor baru
  if (exactOdometer !== null && exactOdometer > 0) {
    return {
      estimatedOdometerKm: exactOdometer,
      deltaKm: Math.max(0, exactOdometer - anchor),
      tripResetDetected: false,
      isExact: true,
      newAnchorOdometerKm: exactOdometer,
    };
  }

  // 2. Hanya TRIP → estimasi dari anchor
  if (currentTrip !== null) {
    const previousTrip = Math.max(0, toFiniteNumber(input.previousTripKm) ?? 0);
    const tripResetDetected = input.isTripReset === true || currentTrip < previousTrip;
    const deltaKm = tripResetDetected
      ? Math.max(0, currentTrip)
      : Math.max(0, currentTrip - previousTrip);
    const estimatedOdometerKm = anchor + deltaKm;

    return {
      estimatedOdometerKm,
      deltaKm,
      tripResetDetected,
      isExact: false,
      newAnchorOdometerKm: estimatedOdometerKm,
    };
  }

  // 3. Tidak ada data → pertahankan anchor
  return {
    estimatedOdometerKm: anchor,
    deltaKm: 0,
    tripResetDetected: false,
    isExact: false,
    newAnchorOdometerKm: anchor,
  };
}
