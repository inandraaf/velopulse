import { getVehicleComponentWear } from "@/services/maintenance.service";

export const dynamic = "force-dynamic";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";
const DEMO_TEMPLATE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

const wearTone: Record<string, { badge: string; bar: string; label: string }> = {
  healthy: { badge: "badge-soft-success", bar: "bg-success", label: "Healthy" },
  warning: { badge: "badge-soft-warning", bar: "bg-warning", label: "Warning" },
  critical: { badge: "badge-soft-danger", bar: "bg-danger", label: "Critical" },
  overdue: { badge: "badge-soft", bar: "bg-muted", label: "Overdue" },
};

export default async function Maintenance() {
  const wearData = await getVehicleComponentWear(DEMO_VEHICLE_ID);
  const criticalCount = wearData.filter((w) => w.wearStatus === "critical").length;
  const warningCount = wearData.filter((w) => w.wearStatus === "warning").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Maintenance</h1>
          <p className="page-subtitle">Pemantauan keausan komponen dan jadwal pemeliharaan</p>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Komponen aktif</div>
                <div className="stat-value">{wearData.length}</div>
                <div className="stat-hint">Total komponen terpasang</div>
              </div>
              <span className="stat-icon tone-accent">
                <i className="bi bi-gear" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Kritis</div>
                <div className="stat-value">{criticalCount}</div>
                <div className="stat-hint">Perlu segera diganti</div>
              </div>
              <span className="stat-icon tone-danger">
                <i className="bi bi-exclamation-octagon" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div>
                <div className="stat-label">Perlu perhatian</div>
                <div className="stat-value">{warningCount}</div>
                <div className="stat-hint">Wear ≥ 70%</div>
              </div>
              <span className="stat-icon tone-warning">
                <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header">
              <h5>Pasang komponen baru</h5>
            </div>
            <div className="card-body">
              <form className="row g-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="vehicle-id">
                    Vehicle ID
                  </label>
                  <input id="vehicle-id" type="text" className="form-control" defaultValue={DEMO_VEHICLE_ID} readOnly />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="template-id">
                    Template ID
                  </label>
                  <input id="template-id" type="text" className="form-control" defaultValue={DEMO_TEMPLATE_ID} readOnly />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="install-odometer">
                    Odometer saat pemasangan (km)
                  </label>
                  <input id="install-odometer" type="number" className="form-control" defaultValue="0" step="0.01" />
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-primary">
                    <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
                    Pasang komponen
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">
              <h5>Panduan status wear</h5>
            </div>
            <div className="card-body d-flex flex-column gap-2">
              <div className="d-flex align-items-center justify-content-between">
                <span className="badge badge-soft-success">Healthy</span>
                <span className="text-dim small">Wear &lt; 70%</span>
              </div>
              <div className="d-flex align-items-center justify-content-between">
                <span className="badge badge-soft-warning">Warning</span>
                <span className="text-dim small">Wear ≥ 70%</span>
              </div>
              <div className="d-flex align-items-center justify-content-between">
                <span className="badge badge-soft-danger">Critical</span>
                <span className="text-dim small">Wear ≥ 90%</span>
              </div>
              <div className="d-flex align-items-center justify-content-between">
                <span className="badge badge-soft">Overdue</span>
                <span className="text-dim small">Wear ≥ 100%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h5>Daftar komponen &amp; keausan</h5>
          <span className="badge badge-soft">{wearData.length} komponen</span>
        </div>
        <div className="card-body p-0">
          {wearData.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <i className="bi bi-inboxes" aria-hidden="true"></i>
              </span>
              <p className="empty-state-title">Belum ada komponen terpasang</p>
              <p className="empty-state-text">Pasang komponen baru melalui form di atas untuk mulai memantau keausan.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Komponen</th>
                    <th>Kategori</th>
                    <th>Wear</th>
                    <th className="text-center">Status</th>
                    <th className="text-end">Terpasang</th>
                    <th className="text-end">Saat ini</th>
                    <th className="text-end">Sisa jarak</th>
                    <th className="text-end">Jadwal ganti</th>
                  </tr>
                </thead>
                <tbody>
                  {wearData.map((item) => {
                    const tone = wearTone[item.wearStatus] ?? wearTone.overdue;
                    return (
                      <tr key={item.installationId}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <i className="bi bi-gear text-dim" aria-hidden="true"></i>
                            <span className="fw-semibold">{item.componentName}</span>
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-soft">{item.category}</span>
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="progress flex-grow-1" style={{ minWidth: "80px", maxWidth: "140px" }}>
                              <div
                                className={`progress-bar ${tone.bar}`}
                                role="progressbar"
                                aria-valuenow={Math.round(item.wearPercentage)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                style={{ width: `${Math.min(item.wearPercentage, 100)}%` }}
                              ></div>
                            </div>
                            <span className="cell-num small text-muted">{item.wearPercentage.toFixed(1)}%</span>
                          </div>
                        </td>
                        <td className="text-center">
                          <span className={`badge ${tone.badge}`}>{tone.label}</span>
                        </td>
                        <td className="text-end cell-num">{item.installedOdometerKm.toFixed(2)} km</td>
                        <td className="text-end cell-num">{item.currentOdometerKm.toFixed(2)} km</td>
                        <td className="text-end cell-num">{item.kmRemaining.toFixed(2)} km</td>
                        <td className="text-end cell-num">{item.nextDueOdometerKm.toFixed(2)} km</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
