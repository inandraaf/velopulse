import { getVehicleTelemetrySummary } from "@/services/telemetry.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "00000000-0000-0000-0000-000000000001";

export default async function Home() {
  const summary = await getVehicleTelemetrySummary(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid mt-4">
      <div className="row mb-4">
        <div className="col-12">
          <h2 className="text-white">Dashboard VeloPulse</h2>
          <p className="text-muted">Ringkasan telemetri dan estimasi sisa bahan bakar</p>
        </div>
      </div>

      {!summary ? (
        <div className="row justify-content-center">
          <div className="col-md-6">
            <div className="card bg-secondary text-white">
              <div className="card-body text-center py-5">
                <i className="bi bi-exclamation-triangle display-4 mb-3"></i>
                <h3 className="card-title">Belum ada data kendaraan</h3>
                <p className="card-text">
                  Silakan tambahkan data kendaraan dan ingest telemetri terlebih dahulu.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="row mb-4">
            <div className="col-md-3">
              <div className="card bg-primary text-white h-100">
                <div className="card-body">
                  <h6 className="card-title text-opacity-75">Odometer Saat Ini</h6>
                  <h3 className="card-text mb-0">{summary.currentOdometerKm.toFixed(2)} km</h3>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-info text-white h-100">
                <div className="card-body">
                  <h6 className="card-title text-opacity-75">Trip Terkini</h6>
                  <h3 className="card-text mb-0">{summary.latestTripKm.toFixed(2)} km</h3>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-success text-white h-100">
                <div className="card-body">
                  <h6 className="card-title text-opacity-75">Avg Konsumsi</h6>
                  <h3 className="card-text mb-0">
                    {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "-"} km/L
                  </h3>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-warning text-dark h-100">
                <div className="card-body">
                  <h6 className="card-title text-opacity-75">Sisa Bahan Bakar</h6>
                  <h3 className="card-text mb-0">{summary.estimatedRemainingLiters.toFixed(2)} L</h3>
                </div>
              </div>
            </div>
          </div>

          <div className="row mb-4">
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header bg-dark text-white">
                  <h5 className="mb-0">Estimasi Jarak Tempuh</h5>
                </div>
                <div className="card-body">
                  <div className="d-flex align-items-center mb-3">
                    <span className="badge bg-primary me-2">{summary.estimatedRemainingKm.toFixed(2)} km</span>
                    <span className="text-muted">jarak yang masih dapat ditempuh</span>
                  </div>
                  <div className="progress" style={{ height: "25px" }}>
                    <div
                      className="progress-bar bg-success"
                      role="progressbar"
                      style={{
                        width: Math.min(
                          (summary.estimatedRemainingKm / 100) * 100,
                          100
                        ),
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header bg-dark text-white">
                  <h5 className="mb-0">Status Bahan Bakar</h5>
                </div>
                <div className="card-body">
                  <div className="d-flex align-items-center mb-3">
                    <span className="badge bg-secondary me-2">{summary.latestFuelBars} bar</span>
                    <span className="text-muted">tangki saat ini</span>
                  </div>
                  <div className="progress" style={{ height: "25px" }}>
                    <div
                      className="progress-bar bg-info"
                      role="progressbar"
                      style={{ width: (summary.latestFuelBars / 10) * 100 }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row">
            <div className="col-12">
              <div className="card h-100">
                <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Informasi Terkini</h5>
                  <span className="badge bg-secondary">
                    {summary.lastRecordedAt ? new Date(summary.lastRecordedAt).toLocaleString("id-ID") : "-"}
                  </span>
                </div>
                <div className="card-body">
                  <table className="table table-dark table-striped">
                    <thead>
                      <tr>
                        <th>Parameter</th>
                        <th>Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Vehicle ID</td>
                        <td>{summary.vehicleId}</td>
                      </tr>
                      <tr>
                        <td>Odometer Saat Ini</td>
                        <td>{summary.currentOdometerKm.toFixed(2)} km</td>
                      </tr>
                      <tr>
                        <td>Trip Terkini</td>
                        <td>{summary.latestTripKm.toFixed(2)} km</td>
                      </tr>
                      <tr>
                        <td>Rata-rata Konsumsi</td>
                        <td>
                          {summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "-"} km/L
                        </td>
                      </tr>
                      <tr>
                        <td>Sisa Bahan Bakar</td>
                        <td>{summary.estimatedRemainingLiters.toFixed(2)} L</td>
                      </tr>
                      <tr>
                        <td>Estimasi Jarak Tempuh</td>
                        <td>{summary.estimatedRemainingKm.toFixed(2)} km</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
