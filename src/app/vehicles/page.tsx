import Link from "next/link";
import { listVehicles } from "./actions";
import VehicleForm from "./vehicle-form";
import { vehicleLabel } from "@/lib/vehicle-label";

export const dynamic = "force-dynamic";

export default async function VehiclesPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicle_id?: string }>;
}) {
  const params = await searchParams;
  const allVehicles = await listVehicles();

  const isCreateMode = params.vehicle_id === "new" || allVehicles.length === 0;
  const selectedVehicle = isCreateMode
    ? null
    : allVehicles.find((v) => v.id === params.vehicle_id) ?? allVehicles[0];

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Kendaraan</h1>
          <p className="page-subtitle">
            Kelola daftar kendaraan yang dipantau VeloPulse
          </p>
        </div>
        <Link href="/vehicles?vehicle_id=new" className="btn btn-primary">
          <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
          Tambah kendaraan
        </Link>
      </div>

      <div className="card mb-3">
        <div className="card-header">
          <h5>Daftar kendaraan</h5>
          <span className="badge badge-soft">{allVehicles.length} kendaraan</span>
        </div>
        <div className="card-body">
          {allVehicles.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <i className="bi bi-truck" aria-hidden="true"></i>
              </span>
              <p className="empty-state-title">Belum ada kendaraan</p>
              <p className="empty-state-text">
                Tambahkan kendaraan pertama kamu lewat form di bawah.
              </p>
            </div>
          ) : (
            <div className="row g-3">
              {allVehicles.map((v) => {
                const isActive = selectedVehicle?.id === v.id;
                return (
                  <div className="col-md-6 col-xl-4" key={v.id}>
                    <Link
                      href={`/vehicles?vehicle_id=${v.id}`}
                      className={`card h-100 text-decoration-none vehicle-card ${
                        isActive ? "vehicle-card-active" : ""
                      }`}
                    >
                      <div className="card-body">
                        <div className="d-flex align-items-start justify-content-between gap-2">
                          <div className="min-w-0">
                            <div className="fw-semibold text-truncate">{v.name}</div>
                            <div className="text-dim small text-truncate">
                              {[v.merk, v.tipe].filter(Boolean).join(" ") || "—"}
                            </div>
                          </div>
                          <span className="badge badge-soft">{v.plate_number}</span>
                        </div>
                        <hr className="divider my-3" />
                        <div className="d-flex justify-content-between small">
                          <span className="text-muted">Odometer</span>
                          <span className="cell-num">
                            {Number(v.current_odometer_km).toFixed(2)} km
                          </span>
                        </div>
                        <div className="d-flex justify-content-between small mt-1">
                          <span className="text-muted">Tangki</span>
                          <span className="cell-num">
                            {Number(v.tank_capacity_liters).toFixed(2)} L
                          </span>
                        </div>
                        {isActive && (
                          <div className="mt-3">
                            <span className="badge badge-soft-accent">
                              <i className="bi bi-check2 me-1" aria-hidden="true"></i>
                              Sedang diatur
                            </span>
                          </div>
                        )}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <VehicleForm
        key={selectedVehicle?.id ?? "new"}
        vehicle={selectedVehicle}
        isCreateMode={isCreateMode}
        vehicleOptions={allVehicles.map((v) => ({
          id: v.id,
          label: vehicleLabel(v),
        }))}
      />
    </>
  );
}
