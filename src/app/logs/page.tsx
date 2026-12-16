import { getVehicleTelemetrySummary } from "@/services/telemetry.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function Logs() {
  const summary = await getVehicleTelemetrySummary(DEMO_VEHICLE_ID);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Logs</h1>
          <p className="page-subtitle">Riwayat telemetri, fuel log, dan maintenance log</p>
        </div>
      </div>

      {!summary ? (
        <div className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
            </span>
            <p className="empty-state-title">Belum ada data</p>
            <p className="empty-state-text">
              Ingest telemetri dan catat maintenance log untuk melihat riwayat di sini.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-4">
              <div className="card stat-card h-100">
                <div className="card-body">
                  <div>
                    <div className="stat-label">Odometer saat ini</div>
                    <div className="stat-value">
                      {summary.currentOdometerKm.toFixed(2)}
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
                    <div className="stat-label">Trip terakhir</div>
                    <div className="stat-value">
                      {summary.latestTripKm.toFixed(2)}
                      <span className="stat-unit">km</span>
                    </div>
                    <div className="stat-hint">Siklus telemetri terakhir</div>
                  </div>
                  <span className="stat-icon tone-success">
                    <i className="bi bi-compass" aria-hidden="true"></i>
                  </span>
                </div>
              </div>
            </div>
            <div className="col-12 col-lg-4">
              <div className="card stat-card h-100">
                <div className="card-body">
                  <div>
                    <div className="stat-label">Rata-rata konsumsi</div>
                    <div className="stat-value">
                      {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "—"}
                      {summary.latestAvgKmPerL && <span className="stat-unit">km/L</span>}
                    </div>
                    <div className="stat-hint">Efisiensi bahan bakar</div>
                  </div>
                  <span className="stat-icon tone-info">
                    <i className="bi bi-fuel-pump" aria-hidden="true"></i>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header">
                  <h5>Telemetry snapshots</h5>
                </div>
                <div className="card-body d-flex flex-column gap-3">
                  <button type="button" className="btn btn-outline-primary w-100">
                    <i className="bi bi-arrow-clockwise me-2" aria-hidden="true"></i>
                    Refresh
                  </button>
                  <div>
                    <div className="text-dim small">Terakhir diperbarui</div>
                    <div className="small fw-semibold">{formatDateTime(summary.lastRecordedAt)}</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header">
                  <h5>Fuel logs</h5>
                </div>
                <div className="card-body d-flex flex-column gap-3">
                  <button type="button" className="btn btn-outline-success w-100">
                    <i className="bi bi-fuel-pump me-2" aria-hidden="true"></i>
                    Tambah fuel log
                  </button>
                  <p className="text-dim small mb-0">Catat pengisian bahan bakar untuk akurasi estimasi.</p>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header">
                  <h5>Maintenance logs</h5>
                </div>
                <div className="card-body d-flex flex-column gap-3">
                  <button type="button" className="btn btn-outline-warning w-100">
                    <i className="bi bi-tools me-2" aria-hidden="true"></i>
                    Tambah maintenance log
                  </button>
                  <p className="text-dim small mb-0">Simpan riwayat servis dan penggantian komponen.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h5>Riwayat telemetry</h5>
              <span className="badge badge-soft">Snapshot terbaru</span>
            </div>
            <div className="card-body p-0">
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th className="text-end">Odometer (km)</th>
                      <th className="text-end">Trip (km)</th>
                      <th className="text-end">Avg (km/L)</th>
                      <th className="text-center">Fuel bars</th>
                      <th className="text-end">Sisa (L)</th>
                      <th className="text-end">Sisa jarak (km)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{formatDateTime(summary.lastRecordedAt)}</td>
                      <td className="text-end cell-num">{summary.currentOdometerKm.toFixed(2)}</td>
                      <td className="text-end cell-num">{summary.latestTripKm.toFixed(2)}</td>
                      <td className="text-end cell-num">
                        {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "—"}
                      </td>
                      <td className="text-center cell-num">{summary.latestFuelBars}</td>
                      <td className="text-end cell-num">{summary.estimatedRemainingLiters.toFixed(2)}</td>
                      <td className="text-end cell-num">{summary.estimatedRemainingKm.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card-footer">
              <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
              Data ditampilkan dari snapshot telemetri terbaru. Gunakan API ingest untuk menambahkan data baru.
            </div>
          </div>
        </>
      )}
    </>
  );
}
