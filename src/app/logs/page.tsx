import { getVehicleTelemetrySummary } from "@/services/telemetry.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

function StatCard({ title, value, subtitle, color }: { title: string; value: React.ReactNode; subtitle: string; color: string }) {
  return (
    <div className="col-md-4">
      <div className="card h-100 text-center">
        <div className="card-body">
          <h6 className="card-title text-muted small text-uppercase">{title}</h6>
          <h3 className={`mb-2 fw-bold ${color}`}>{value}</h3>
          <p className="text-muted small mb-0">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

export default async function Logs() {
  const summary = await getVehicleTelemetrySummary(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid">
      {/* Header */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h1 className="h3 mb-1">Logs</h1>
              <p className="text-muted mb-0">
                Riwayat telemetri, fuel log, dan maintenance log
              </p>
            </div>
          </div>
        </div>
      </div>

      {!summary ? (
        <div className="row justify-content-center">
          <div className="col-md-6">
            <div className="card h-100">
              <div className="card-body text-center py-5">
                <i className="bi bi-exclamation-triangle display-4 mb-3 opacity-50"></i>
                <h5 className="mb-2">Belum ada data</h5>
                <p className="text-muted mb-0">
                  Silakan ingest telemetri dan catat maintenance log terlebih dahulu.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="row mb-4">
            <StatCard
              title="Odometer Saat Ini"
              value={summary.currentOdometerKm.toFixed(2)}
              subtitle="km"
              color="text-primary"
            />
            <StatCard
              title="Trip Terakhir"
              value={summary.latestTripKm.toFixed(2)}
              subtitle="km"
              color="text-success"
            />
            <StatCard
              title="Rata-rata Konsumsi"
              value={summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "-"}
              subtitle="km/L"
              color="text-info"
            />
          </div>

          {/* Quick Actions */}
          <div className="row mb-4">
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Telemetry Snapshots</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-primary w-auto">
                      <i className="bi bi-sync me-1"></i> Refresh
                    </button>
                  </div>
                  <div className="mt-3 p-3 bg-light text-dark rounded">
                    <p className="mb-1"><strong>Terakhir diperbarui:</strong></p>
                    <p className="text-muted small mb-0">
                      {summary.lastRecordedAt ? new Date(summary.lastRecordedAt).toLocaleString("id-ID") : "-"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Fuel Logs</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-success w-auto">
                      <i className="bi bi-fuel-pump me-1"></i> Tambah Fuel Log
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Maintenance Logs</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-warning w-auto">
                      <i className="bi bi-tools me-1"></i> Tambah Maintenance Log
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Telemetry Table */}
          <div className="row">
            <div className="col-12">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Riwayat Telemetry</h5>
                  <span className="badge bg-secondary">Snapshot terbaru</span>
                </div>
                <div className="card-body">
                  <div className="table-responsive">
                    <table className="table table-dark table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th className="text-center">Odometer (km)</th>
                          <th className="text-center">Trip (km)</th>
                          <th className="text-center">Avg (km/L)</th>
                          <th className="text-center">Fuel Bars</th>
                          <th className="text-center">Sisa (L)</th>
                          <th className="text-end">Sisa Jarak (km)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            {summary.lastRecordedAt ? new Date(summary.lastRecordedAt).toLocaleString("id-ID") : "-"}
                          </td>
                          <td className="text-center">{summary.currentOdometerKm.toFixed(2)}</td>
                          <td className="text-center">{summary.latestTripKm.toFixed(2)}</td>
                          <td className="text-center">
                            {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "-"}
                          </td>
                          <td className="text-center">{summary.latestFuelBars}</td>
                          <td className="text-center">{summary.estimatedRemainingLiters.toFixed(2)}</td>
                          <td className="text-end">{summary.estimatedRemainingKm.toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="text-muted text-center mt-3">
                    <i className="bi bi-info-circle me-1"></i>
                    Data ditampilkan dari snapshot telemetri terbaru. Gunakan API ingest untuk menambahkan data baru.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
