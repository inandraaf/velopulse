import { getVehicleComponentWear, installComponent } from "@/services/maintenance.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";
const DEMO_TEMPLATE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

export default async function Maintenance() {
  const wearData = await getVehicleComponentWear(DEMO_VEHICLE_ID);

  return (
    <div className="container-fluid mt-4">
      <div className="row mb-4">
        <div className="col-12">
          <h2 className="text-white">Maintenance</h2>
          <p className="text-muted">Pemantauan keausan komponen dan jadwal pemeliharaan</p>
        </div>
      </div>

      <div className="row mb-4">
        <div className="col-md-6">
          <div className="card bg-dark">
            <div className="card-header">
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
                  <button type="submit" className="btn btn-primary">
                    <i className="bi bi-plus-circle me-1"></i> Pasang Komponen
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card bg-dark">
            <div className="card-header">
              <h5 className="mb-0">Ringkasan Status</h5>
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-between text-center mb-3">
                <div>
                  <h3 className="text-white mb-0">{wearData.length}</h3>
                  <p className="text-muted small mb-0">Komponen Aktif</p>
                </div>
                <div>
                  <h3 className="text-danger mb-0">
                    {wearData.filter((w) => w.wearStatus === "critical").length}
                  </h3>
                  <p className="text-muted small mb-0">Kritis</p>
                </div>
                <div>
                  <h3 className="text-warning mb-0">
                    {wearData.filter((w) => w.wearStatus === "warning").length}
                  </h3>
                  <p className="text-muted small mb-0">Perlu Perhatian</p>
                </div>
              </div>
              <div className="alert alert-info">
                <i className="bi bi-info-circle me-1"></i>
                  Komponen dengan wear &gt;= 70% ditandai sebagai perlu perhatian, &gt;= 90% kritis, dan &gt;= 100% terlambat diganti.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row">
        <div className="col-12">
          <div className="card">
            <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Daftar Komponen & Keausan</h5>
              <span className="badge bg-secondary">
                {wearData.length} komponen
              </span>
            </div>
            <div className="card-body">
              {wearData.length === 0 ? (
                <div className="text-center text-muted py-4">
                  <i className="bi bi-inboxes display-4 mb-3"></i>
                  <p>Belum ada komponen terpasang pada kendaraan ini.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-dark table-hover">
                    <thead>
                      <tr>
                        <th>Komponen</th>
                        <th>Kategori</th>
                        <th>Wear</th>
                        <th>Status</th>
                        <th>Odometer Terpasang</th>
                        <th>Odometer Saat Ini</th>
                        <th>Sisa Jarak</th>
                        <th>Jadwal Ganti</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wearData.map((item) => (
                        <tr key={item.installationId}>
                          <td>
                            <strong>{item.componentName}</strong>
                          </td>
                          <td>
                            <span className="badge bg-secondary">{item.category}</span>
                          </td>
                          <td>
                            <div className="progress" style={{ height: "8px", width: "100px" }}>
                              <div
                                className={`progress-bar ${
                                  item.wearStatus === "healthy"
                                    ? "bg-success"
                                    : item.wearStatus === "warning"
                                      ? "bg-warning"
                                      : item.wearStatus === "critical"
                                        ? "bg-danger"
                                        : "bg-dark"
                                }`}
                                role="progressbar"
                                style={{ width: `${item.wearPercentage}%` }}
                              ></div>
                            </div>
                            <span className="small text-muted">
                              {item.wearPercentage.toFixed(1)}%
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                item.wearStatus === "healthy"
                                  ? "bg-success"
                                  : item.wearStatus === "warning"
                                    ? "bg-warning"
                                    : item.wearStatus === "critical"
                                      ? "bg-danger"
                                      : "bg-dark"
                              }`}
                            >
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
