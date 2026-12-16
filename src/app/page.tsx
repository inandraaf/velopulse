import { getVehicleTelemetrySummary } from "@/services/telemetry.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

interface MetricCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: string;
  color: "primary" | "info" | "success" | "warning";
}

function MetricCard({ title, value, subtitle, icon, color }: MetricCardProps) {
  const colorMap = {
    primary: "bg-primary text-white",
    info: "bg-info text-white",
    success: "bg-success text-white",
    warning: "bg-warning text-dark",
  };
  return (
    <div className="col-md-3">
      <div className={`card h-100 ${colorMap[color]}`}>
        <div className="card-body d-flex align-items-center justify-content-between">
          <div>
            <h6 className="card-title text-opacity-75 mb-1">{title}</h6>
            <h3 className="card-text mb-0 fw-bold">{value}</h3>
            <p className="text-opacity-50 small mb-0">{subtitle}</p>
          </div>
          <div className="d-flex align-items-center justify-content-center bg-opacity-10 rounded-circle p-2">
            <i className={`bi ${icon} fs-4`}></i>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  const summary = await getVehicleTelemetrySummary(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid">
      {/* Header */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h1 className="h3 mb-1">Dashboard VeloPulse</h1>
              <p className="text-muted mb-0">
                Ringkasan telemetri dan estimasi sisa bahan bakar
              </p>
            </div>
            <span className="badge bg-secondary">
              {summary?.lastRecordedAt
                ? new Date(summary.lastRecordedAt).toLocaleString("id-ID")
                : "-"}
            </span>
          </div>
        </div>
      </div>

      {!summary ? (
        <div className="row justify-content-center">
          <div className="col-md-6 col-lg-4">
            <div className="card bg-secondary text-white h-100">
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
          {/* Metric Cards */}
          <div className="row mb-4">
            <MetricCard
              title="Odometer Saat Ini"
              value={`${summary.currentOdometerKm.toFixed(2)} km`}
              subtitle="Total jarak tempuh"
              icon="bi-speedometer2"
              color="primary"
            />
            <MetricCard
              title="Trip Terkini"
              value={`${summary.latestTripKm.toFixed(2)} km`}
              subtitle="Trip dalam siklus ini"
              icon="bi-compass"
              color="info"
            />
            <MetricCard
              title="Avg Konsumsi"
              value={
                summary.latestAvgKmPerL
                  ? `${summary.latestAvgKmPerL.toFixed(2)} km/L`
                  : "-"
              }
              subtitle="Efisiensi bahan bakar"
              icon="bi-fuel-pump"
              color="success"
            />
            <MetricCard
              title="Sisa Bahan Bakar"
              value={`${summary.estimatedRemainingLiters.toFixed(2)} L`}
              subtitle="Estimasi sisa di tangki"
              icon="bi-battery-half"
              color="warning"
            />
          </div>

          {/* Progress Cards */}
          <div className="row mb-4">
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Estimasi Jarak Tempuh</h5>
                  <span className="badge bg-primary">
                    {summary.estimatedRemainingKm.toFixed(2)} km
                  </span>
                </div>
                <div className="card-body">
                  <div className="d-flex align-items-center mb-3">
                    <span className="text-muted small me-2">
                      Jarak yang masih dapat ditempuh
                    </span>
                  </div>
                  <div className="progress" style={{ height: "12px" }}>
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
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Status Bahan Bakar</h5>
                  <span className="badge bg-secondary">
                    {summary.latestFuelBars} bar
                  </span>
                </div>
                <div className="card-body">
                  <div className="d-flex align-items-center mb-3">
                    <span className="text-muted small me-2">
                      Tingkat tangki saat ini
                    </span>
                  </div>
                  <div className="progress" style={{ height: "12px" }}>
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

          {/* Info Table */}
          <div className="row">
            <div className="col-12">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Informasi Terkini</h5>
                </div>
                <div className="card-body">
                  <div className="table-responsive">
                    <table className="table table-dark table-hover mb-0">
                      <tbody>
                        <tr>
                          <td className="fw-semibold text-muted" width="40%">
                            Vehicle ID
                          </td>
                          <td>{summary.vehicleId}</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted">
                            Odometer Saat Ini
                          </td>
                          <td>{summary.currentOdometerKm.toFixed(2)} km</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted">
                            Trip Terkini
                          </td>
                          <td>{summary.latestTripKm.toFixed(2)} km</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted">
                            Rata-rata Konsumsi
                          </td>
                          <td>
                            {summary.latestAvgKmPerL
                              ? summary.latestAvgKmPerL.toFixed(2) + " km/L"
                              : "-"}
                          </td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted">
                            Sisa Bahan Bakar
                          </td>
                          <td>{summary.estimatedRemainingLiters.toFixed(2)} L</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted">
                            Estimasi Jarak Tempuh
                          </td>
                          <td>{summary.estimatedRemainingKm.toFixed(2)} km</td>
                        </tr>
                      </tbody>
                    </table>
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
