import { getVehicleComponentWear, installComponent } from "@/services/maintenance.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";
const DEMO_TEMPLATE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

export default async function Maintenance() {
  const wearData = await getVehicleComponentWear(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid">
      <div className="row mb-4">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h1 className="h3 mb-1">Maintenance</h1>
              <p className="text-muted mb-0">
                Pemantauan keausan komponen dan jadwal pemeliharaan
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="row mb-4">
        <div className="col-md-4">
          <div className="card h-100 text-center">
            <div className="card-body">
              <h6 className="card-title text-muted small text-uppercase">Komponen Aktif</h6>
              <h3 className="mb-2 fw-bold text-primary">{wearData.length}</h3>
              <p className="text-muted small mb-0">Total komponen terpasang</p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100 text-center">
            <div className="card-body">
              <h6 className="card-title text-muted small text-uppercase">Kritis</h6>
              <h3 className="mb-2 fw-bold text-danger">{wearData.filter((w) => w.wearStatus === "critical").length}</h3>
              <p className="text-muted small mb-0">Perlu segera diganti</p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100 text-center">
            <div className="card-body">
              <h6 className="card-title text-muted small text-uppercase">Perlu Perhatian</h6>
              <h3 className="mb-2 fw-bold text-warning">{wearData.filter((w) => w.wearStatus === "warning").length}</h3>
              <p className="text-muted small mb-0">Wear &gt;= 70%</p>
            </div>
          </div>
        </div>
      </div>

      <div className="row mb-4">
        {/* Install Form */}
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Pasang Komponen Baru</h5>
            </div>
            <div className="card-body">
              <form className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Vehicle ID</label>
                  <input
                    type="text"
                    className="form-control"
                    defaultValue={DEMO_VEHICLE_ID}
                    readOnly
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Template ID</label>
                  <input
                    type="text"
                    className="form-control"
                    defaultValue={DEMO_TEMPLATE_ID}
                    readOnly
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Odometer Saat Pemasangan (km)</label>
                  <input
                    type="number"
                    className="form-control"
                    defaultValue="0"
                    step="0.01"
                  />
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-primary w-auto">
                    <i className="bi bi-plus-circle me-1"></i> Pasang Komponen
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Panduan Status Wear</h5>
            </div>
            <div className="card-body">
              <div className="d-flex align-items-center mb-2">
                <span className="badge bg-success me-2">Healthy</span>
                <span className="text-muted small">Wear &lt; 70%</span>
              </div>
              <div className="d-flex align-items-center mb-2">
                <span className="badge bg-warning me-2">Warning</span>
                <span className="text-muted small">Wear &gt;= 70%</span>
              </div>
              <div className="d-flex align-items-center mb-2">
                <span className="badge bg-danger me-2">Critical</span>
                <span className="text-muted small">Wear &gt;= 90%</span>
              </div>
              <div className="d-flex align-items-center">
                <span className="badge bg-dark me-2">Overdue</span>
                <span className="text-muted small">Wear &gt;= 100%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Component Table */}
      <div className="row">
        <div className="col-12">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Daftar Komponen & Keausan</h5>
              <span className="badge bg-secondary">{wearData.length} komponen</span>
            </div>
            <div className="card-body">
              {wearData.length === 0 ? (
                <div className="text-center text-muted py-5">
                  <i className="bi bi-inboxes display-4 mb-3 opacity-50"></i>
                  <h5 className="mb-2">Belum ada komponen terpasang</h5>
                  <p className="mb-0">Silakan pasang komponen baru melalui form di atas.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-dark table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Komponen</th>
                        <th>Kategori</th>
                        <th className="text-center">Wear</th>
                        <th className="text-center">Status</th>
                        <th>Odometer Terpasang</th>
                        <th>Odometer Saat Ini</th>
                        <th className="text-end">Sisa Jarak</th>
                        <th className="text-end">Jadwal Ganti</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wearData.map((item) => (
                        <tr key={item.installationId}>
                          <td>
                            <div className="d-flex align-items-center">
                              <i className="bi bi-gear me-2 text-muted"></i>
                              <strong>{item.componentName}</strong>
                            </div>
                          </td>
                          <td>
                            <span className="badge bg-secondary">{item.category}</span>
                          </td>
                          <td>
                            <div className="progress" style={{ height: "8px", width: "120px", flex: "0 0 120px" }}>
                              <div
                                className={`progress-bar ${item.wearStatus === "healthy" ? "bg-success" : item.wearStatus === "warning" ? "bg-warning" : item.wearStatus === "critical" ? "bg-danger" : "bg-dark"}`}
                                role="progressbar"
                                style={{ width: `${item.wearPercentage}%` }}
                              ></div>
                            </div>
                            <span className="ms-2 small text-muted fw-semibold">
                              {item.wearPercentage.toFixed(1)}%
                            </span>
                          </td>
                          <td className="text-center">
                            <span className={`badge ${item.wearStatus === "healthy" ? "bg-success" : item.wearStatus === "warning" ? "bg-warning" : item.wearStatus === "critical" ? "bg-danger" : "bg-dark"}`}>
                              {item.wearStatus}
                            </span>
                          </td>
                          <td>{item.installedOdometerKm.toFixed(2)} km</td>
                          <td>{item.currentOdometerKm.toFixed(2)} km</td>
                          <td>{item.kmRemaining.toFixed(2)} km</td>
                          <td>{item.nextDueOdometerKm.toFixed(2)} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
