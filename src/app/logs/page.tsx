import { getVehicleTelemetrySummary } from "@/services/telemetry.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

export default async function Logs() {
  const summary = await getVehicleTelemetrySummary(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid mt-4">
      <div className="row mb-4">
        <div className="col-12">
          <h2 className="text-white">Logs</h2>
          <p className="text-muted">Riwayat telemetri, fuel log, dan maintenance log</p>
        </div>
      </div>

      {!summary ? (
        <div className="row justify-content-center">
          <div className="col-md-6">
            <div className="card bg-secondary text-white">
              <div className="card-body text-center py-5">
                <i className="bi bi-exclamation-triangle display-4 mb-3"></i>
                <h3 className="card-title">Belum ada data</h3>
                <p className="card-text">
                  Silakan ingest telemetri dan catat maintenance log terlebih dahulu.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="row mb-4">
            <div className="col-md-4">
              <div className="card bg-dark">
                <div className="card-header">
                  <h5 className="mb-0">Telemetry Snapshots</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-primary">
                      <i className="bi bi-sync me-1"></i> Refresh
                    </button>
                  </div>
                  <div className="mt-3 p-3 bg-light text-dark rounded">
                    <p className="mb-1"><strong>Terakhir diperbarui:</strong></p>
                    <p className="mb-0 text-muted">
                      {summary.lastRecordedAt ? new Date(summary.lastRecordedAt).toLocaleString("id-ID") : "-"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card bg-dark">
                <div className="card-header">
                  <h5 className="mb-0">Fuel Logs</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-success">
                      <i className="bi bi-fuel-pump me-1"></i> Tambah Fuel Log
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card bg-dark">
                <div className="card-header">
                  <h5 className="mb-0">Maintenance Logs</h5>
                </div>
                <div className="card-body">
                  <div className="d-grid">
                    <button className="btn btn-outline-warning">
                      <i className="bi bi-tools me-1"></i> Tambah Maintenance Log
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row">
            <div className="col-12">
              <div className="card">
                <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Riwayat Telemetry</h5>
                  <span className="badge bg-secondary">Snapshot terbaru</span>
                </div>
                <div className="card-body">
                  <div className="table-responsive">
                    <table className="table table-dark table-hover">
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>Odometer (km)</th>
                          <th>Trip (km)</th>
                          <th>Avg (km/L)</th>
                          <th>Fuel Bars</th>
                          <th>Sisa (L)</th>
                          <th>Sisa Jarak (km)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            {summary.lastRecordedAt ? new Date(summary.lastRecordedAt).toLocaleString("id-ID") : "-"}
                          </td>
                          <td>{summary.currentOdometerKm.toFixed(2)}</td>
                          <td>{summary.latestTripKm.toFixed(2)}</td>
                          <td>
                            {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "-"}
                          </td>
                          <td>{summary.latestFuelBars}</td>
                          <td>{summary.estimatedRemainingLiters.toFixed(2)}</td>
                          <td>{summary.estimatedRemainingKm.toFixed(2)}</td>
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
