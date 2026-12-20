import Link from "next/link";
import { getVehicleTelemetrySummary, getTelemetryHistory } from "@/services/telemetry.service";
import { getMaintenanceHistory } from "@/services/maintenance.service";
import { listVehicles } from "../vehicles/actions";
import VehicleSwitcher from "@/components/vehicle-switcher";
import { db } from "@/db";
import { fuelLogs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatIdr(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

async function getFuelHistory(vehicleId: string, limit = 50) {
  const rows = await db
    .select({
      id: fuelLogs.id,
      filledAt: fuelLogs.filled_at,
      odometerKm: fuelLogs.odometer_km,
      liters: fuelLogs.liters,
      totalCostIdr: fuelLogs.total_cost_idr,
      fuelType: fuelLogs.fuel_type,
      isFullTank: fuelLogs.is_full_tank,
      syncStatus: fuelLogs.chiflow_sync_status,
    })
    .from(fuelLogs)
    .where(eq(fuelLogs.vehicle_id, vehicleId))
    .orderBy(desc(fuelLogs.filled_at))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    filledAt: row.filledAt,
    odometerKm: Number(row.odometerKm),
    liters: Number(row.liters),
    totalCostIdr: Number(row.totalCostIdr),
    fuelType: row.fuelType,
    isFullTank: row.isFullTank,
    syncStatus: row.syncStatus,
  }));
}

export default async function Logs({
  searchParams,
}: {
  searchParams: Promise<{ vehicle_id?: string }>;
}) {
  const params = await searchParams;
  const allVehicles = await listVehicles();
  const vehicle =
    allVehicles.find((v) => v.id === params.vehicle_id) ?? allVehicles[0] ?? null;

  if (!vehicle) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1 className="page-title">Riwayat</h1>
            <p className="page-subtitle">Riwayat telemetri, catatan BBM, dan catatan servis</p>
          </div>
        </div>
        <div className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
            </span>
            <p className="empty-state-title">Belum ada data</p>
            <p className="empty-state-text">
              Tambahkan kendaraan terlebih dahulu agar riwayat bisa ditampilkan.
            </p>
            <Link href="/vehicles?vehicle_id=new" className="btn btn-primary mt-3">
              <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
              Tambah kendaraan
            </Link>
          </div>
        </div>
      </>
    );
  }

  const [summary, telemetryHistory, fuelHistory, maintenanceHistory] = await Promise.all([
    getVehicleTelemetrySummary(vehicle.id),
    getTelemetryHistory(vehicle.id, 50),
    getFuelHistory(vehicle.id, 50),
    getMaintenanceHistory(vehicle.id, 50),
  ]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Riwayat</h1>
          <p className="page-subtitle">Riwayat telemetri, catatan BBM, dan catatan servis</p>
          <div className="page-meta">
            <span className="badge badge-soft-accent">{vehicle.name}</span>
            <span className="badge badge-soft">{vehicle.plate_number}</span>
          </div>
        </div>
      </div>

      <VehicleSwitcher
        vehicles={allVehicles}
        selectedId={vehicle.id}
        basePath="/logs"
        label="Pilih kendaraan"
      />

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Odometer saat ini</div>
                <div className="stat-value">
                  {Number(vehicle.current_odometer_km).toFixed(2)}
                  <span className="stat-unit">km</span>
                </div>
                <div className="stat-hint">Total jarak tempuh</div>
              </div>
              <span className="stat-icon tone-accent">
                <i className="bi bi-speedometer2" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Snapshot telemetri</div>
                <div className="stat-value">{telemetryHistory.length}</div>
                <div className="stat-hint">Data tercatat</div>
              </div>
              <span className="stat-icon tone-success">
                <i className="bi bi-broadcast" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Catatan BBM &amp; servis</div>
                <div className="stat-value">{fuelHistory.length + maintenanceHistory.length}</div>
                <div className="stat-hint">
                  {fuelHistory.length} BBM · {maintenanceHistory.length} servis
                </div>
              </div>
              <span className="stat-icon tone-info">
                <i className="bi bi-journal-text" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header">
          <h5>Riwayat telemetri</h5>
          <span className="badge badge-soft">{telemetryHistory.length} snapshot</span>
        </div>
        <div className="card-body p-0">
          {telemetryHistory.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <i className="bi bi-broadcast" aria-hidden="true"></i>
              </span>
              <p className="empty-state-title">Belum ada snapshot telemetri</p>
              <p className="empty-state-text">
                Kirim data telemetri lewat endpoint ingest untuk melihat riwayat di sini.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th className="text-end">Odometer (km)</th>
                    <th className="text-end">Trip (km)</th>
                    <th className="text-end">Rata-rata (km/L)</th>
                    <th className="text-center">Bar BBM</th>
                    <th className="text-end">Sisa (L)</th>
                    <th className="text-end">Sisa jarak (km)</th>
                  </tr>
                </thead>
                <tbody>
                  {telemetryHistory.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateTime(row.recordedAt)}</td>
                      <td className="text-end cell-num">{row.odometerKm.toFixed(2)}</td>
                      <td className="text-end cell-num">{row.tripKm.toFixed(2)}</td>
                      <td className="text-end cell-num">
                        {row.avgKmPerL ? row.avgKmPerL.toFixed(2) : "—"}
                      </td>
                      <td className="text-center cell-num">{row.fuelBars}</td>
                      <td className="text-end cell-num">
                        {row.estimatedRemainingLiters.toFixed(2)}
                      </td>
                      <td className="text-end cell-num">
                        {row.estimatedRemainingKm.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {summary?.lastRecordedAt && (
          <div className="card-footer">
            <i className="bi bi-clock me-1" aria-hidden="true"></i>
            Pembaruan terakhir: {formatDateTime(summary.lastRecordedAt)}
          </div>
        )}
      </div>

      <div className="card mb-3">
        <div className="card-header">
          <h5>Catatan BBM</h5>
          <span className="badge badge-soft">{fuelHistory.length} catatan</span>
        </div>
        <div className="card-body p-0">
          {fuelHistory.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <i className="bi bi-fuel-pump" aria-hidden="true"></i>
              </span>
              <p className="empty-state-title">Belum ada catatan BBM</p>
              <p className="empty-state-text">
                Catat pengisian bahan bakar untuk akurasi estimasi.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th className="text-end">Odometer (km)</th>
                    <th className="text-end">Liter</th>
                    <th className="text-end">Total (Rp)</th>
                    <th>Jenis</th>
                    <th className="text-center">Full tank</th>
                    <th className="text-center">Sinkron Chiflow</th>
                  </tr>
                </thead>
                <tbody>
                  {fuelHistory.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateTime(row.filledAt)}</td>
                      <td className="text-end cell-num">{row.odometerKm.toFixed(2)}</td>
                      <td className="text-end cell-num">{row.liters.toFixed(2)}</td>
                      <td className="text-end cell-num">{formatIdr(row.totalCostIdr)}</td>
                      <td>{row.fuelType || "—"}</td>
                      <td className="text-center">
                        {row.isFullTank ? (
                          <i className="bi bi-check-circle text-success" aria-hidden="true"></i>
                        ) : (
                          <span className="text-dim">—</span>
                        )}
                      </td>
                      <td className="text-center">
                        <span
                          className={`badge ${
                            row.syncStatus === "synced"
                              ? "badge-soft-success"
                              : row.syncStatus === "failed"
                                ? "badge-soft-danger"
                                : "badge-soft"
                          }`}
                        >
                          {row.syncStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h5>Catatan servis</h5>
          <span className="badge badge-soft">{maintenanceHistory.length} catatan</span>
        </div>
        <div className="card-body p-0">
          {maintenanceHistory.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <i className="bi bi-tools" aria-hidden="true"></i>
              </span>
              <p className="empty-state-title">Belum ada catatan servis</p>
              <p className="empty-state-text">
                Simpan riwayat servis dan penggantian komponen.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th className="text-end">Odometer (km)</th>
                    <th>Bengkel</th>
                    <th className="text-end">Biaya (Rp)</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {maintenanceHistory.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateTime(row.servicedAt)}</td>
                      <td className="text-end cell-num">{row.odometerKm.toFixed(2)}</td>
                      <td>{row.workshopName}</td>
                      <td className="text-end cell-num">{formatIdr(row.totalCostIdr)}</td>
                      <td className="text-dim small">{row.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
