import Link from "next/link";
import { vehicleLabel } from "@/lib/vehicle-label";

export interface VehicleSwitcherItem {
  id: string;
  name: string;
  merk?: string | null;
  tipe?: string | null;
  plate_number?: string | null;
}

interface VehicleSwitcherProps {
  vehicles: VehicleSwitcherItem[];
  selectedId: string;
  basePath: string;
  label?: string;
}

export default function VehicleSwitcher({
  vehicles,
  selectedId,
  basePath,
  label = "Pilih kendaraan",
}: VehicleSwitcherProps) {
  if (vehicles.length <= 1) return null;

  return (
    <div className="card mb-3">
      <div className="card-header">
        <h5>{label}</h5>
        <span className="badge badge-soft">{vehicles.length} kendaraan</span>
      </div>
      <div className="card-body">
        <div className="row g-2">
          {vehicles.map((v) => {
            const isActive = v.id === selectedId;
            return (
              <div className="col-12 col-md-6 col-xl-4" key={v.id}>
                <Link
                  href={`${basePath}?vehicle_id=${v.id}`}
                  className={`card h-100 text-decoration-none vehicle-card ${
                    isActive ? "vehicle-card-active" : ""
                  }`}
                >
                  <div className="card-body py-3">
                    <div className="d-flex align-items-center justify-content-between gap-2">
                      <div className="min-w-0">
                        <div className="fw-semibold text-truncate">{v.name}</div>
                        <div className="text-dim small text-truncate">
                          {[v.merk, v.tipe].filter(Boolean).join(" ") || "—"}
                        </div>
                      </div>
                      {isActive ? (
                        <span className="badge badge-soft-accent">
                          <i className="bi bi-check2 me-1" aria-hidden="true"></i>
                          Dipilih
                        </span>
                      ) : (
                        <span className="badge badge-soft">{v.plate_number || "—"}</span>
                      )}
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
