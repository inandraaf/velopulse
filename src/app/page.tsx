import Link from "next/link";
import { getVehicleTelemetrySummary } from "@/services/telemetry.service";
import { listVehicles } from "./vehicles/actions";
import VehicleSwitcher from "@/components/vehicle-switcher";

export const dynamic = "force-dynamic";

type Tone = "accent" | "success" | "warning" | "info" | "danger";

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  hint: string;
  icon: string;
  tone: Tone;
}

function MetricCard({ label, value, unit, hint, icon, tone }: MetricCardProps) {
  return (
    <div className="col-6 col-xl-3">
      <div className="card stat-card h-100">
        <div className="card-body">
          <div className="min-w-0">
            <div className="stat-label">{label}</div>
            <div className="stat-value">
              {value}
              {unit && <span className="stat-unit">{unit}</span>}
            </div>
            <div className="stat-hint">{hint}</div>
          </div>
          <span className={`stat-icon tone-${tone}`}>
            <i className={`bi ${icon}`} aria-hidden="true"></i>
          </span>
        </div>
      </div>
    </div>
  );
}

function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ vehicle_id?: string }>;
}) {
  const params = await searchParams;
  const allVehicles = await listVehicles();
  const vehicle =
    allVehicles.find((v) => v.id === params.vehicle_id) ?? allVehicles[0] ?? null;

  if (!vehicle) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1 className="page-title">Dasbor</h1>
            <p className="page-subtitle">Ringkasan telemetri dan estimasi sisa bahan bakar</p>
          </div>
        </div>
        <div className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <i className="bi bi-truck" aria-hidden="true"></i>
            </span>
            <p className="empty-state-title">Belum ada kendaraan</p>
            <p className="empty-state-text">
              Tambahkan kendaraan terlebih dahulu agar dashboard bisa menampilkan data.
            </p>
            <Link href="/vehicles?vehicle_id=new" className="btn btn-primary mt-3">
              <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
              Tambah kendaraan
            </Link>
          </div>
        </div>
      </>
    );
  }

  const summary = await getVehicleTelemetrySummary(vehicle.id);

  if (!summary) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1 className="page-title">Dasbor</h1>
            <p className="page-subtitle">Ringkasan telemetri dan estimasi sisa bahan bakar</p>
            <div className="page-meta">
              <span className="badge badge-soft-accent">{vehicle.name}</span>
              <span className="badge badge-soft">{vehicle.plate_number}</span>
            </div>
          </div>
        </div>
        <VehicleSwitcher
          vehicles={allVehicles}
          selectedId={vehicle.id}
          basePath="/"
          label="Pilih kendaraan"
        />
        <div className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <i className="bi bi-broadcast" aria-hidden="true"></i>
            </span>
            <p className="empty-state-title">Belum ada data telemetri</p>
            <p className="empty-state-text">
              Kendaraan sudah terdaftar. Kirim data telemetri lewat endpoint ingest untuk melihat
              ringkasan di sini.
            </p>
          </div>
        </div>
      </>
    );
  }

  const fuelPercent = Math.min((summary.latestFuelBars / 10) * 100, 100);
  const rangePercent = Math.min((summary.estimatedRemainingKm / 100) * 100, 100);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dasbor</h1>
          <p className="page-subtitle">Ringkasan telemetri dan estimasi sisa bahan bakar</p>
          <div className="page-meta">
            <span className="badge badge-soft-accent">{summary.name}</span>
            <span className="badge badge-soft">{summary.plateNumber}</span>
            <span className="text-dim small">
              <i className="bi bi-clock me-1" aria-hidden="true"></i>
              {formatDateTime(summary.lastRecordedAt)}
            </span>
          </div>
        </div>
      </div>

      <VehicleSwitcher
        vehicles={allVehicles}
        selectedId={vehicle.id}
        basePath="/"
        label="Pilih kendaraan"
      />

      <div className="row g-3 mb-3">
        <MetricCard
          label="Odometer"
          value={summary.currentOdometerKm.toFixed(2)}
          unit="km"
          hint="Total jarak tempuh"
          icon="bi-speedometer2"
          tone="accent"
        />
        <MetricCard
          label="Trip terkini"
          value={summary.latestTripKm.toFixed(2)}
          unit="km"
          hint="Trip dalam siklus ini"
          icon="bi-compass"
          tone="info"
        />
        <MetricCard
          label="Konsumsi rata-rata"
          value={summary.latestAvgKmPerL ? summary.latestAvgKmPerL.toFixed(2) : "—"}
          unit={summary.latestAvgKmPerL ? "km/L" : undefined}
          hint="Efisiensi bahan bakar"
          icon="bi-fuel-pump"
          tone="success"
        />
        <MetricCard
          label="Sisa bahan bakar"
          value={summary.estimatedRemainingLiters.toFixed(2)}
          unit="L"
          hint="Estimasi isi tangki"
          icon="bi-battery-half"
          tone="warning"
        />
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header">
              <h5>Estimasi jarak tempuh</h5>
              <span className="badge badge-soft-success">
                {summary.estimatedRemainingKm.toFixed(2)} km
              </span>
            </div>
            <div className="card-body">
              <p className="text-muted small mb-3">
                Jarak yang masih dapat ditempuh dengan bahan bakar saat ini.
              </p>
              <div className="progress" role="progressbar" aria-label="Estimasi jarak tempuh" aria-valuenow={Math.round(rangePercent)} aria-valuemin={0} aria-valuemax={100}>
                <div className="progress-bar bg-success" style={{ width: `${rangePercent}%` }}></div>
              </div>
              <div className="d-flex justify-content-between mt-2 text-dim small">
                <span>0 km</span>
                <span>100 km</span>
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header">
              <h5>Status bahan bakar</h5>
              <span className="badge badge-soft-info">{summary.latestFuelBars} bar</span>
            </div>
            <div className="card-body">
              <p className="text-muted small mb-3">Tingkat tangki berdasarkan indikator terakhir.</p>
              <div className="progress" role="progressbar" aria-label="Status bahan bakar" aria-valuenow={Math.round(fuelPercent)} aria-valuemin={0} aria-valuemax={100}>
                <div className="progress-bar bg-info" style={{ width: `${fuelPercent}%` }}></div>
              </div>
              <div className="d-flex justify-content-between mt-2 text-dim small">
                <span>Kosong</span>
                <span>Penuh</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header">
              <h5>Informasi terkini</h5>
            </div>
            <div className="card-body">
              <div className="metric-row">
                <span className="metric-row-label">ID kendaraan</span>
                <span className="metric-row-value text-break">{summary.vehicleId}</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Odometer saat ini</span>
                <span className="metric-row-value">{summary.currentOdometerKm.toFixed(2)} km</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Trip terkini</span>
                <span className="metric-row-value">{summary.latestTripKm.toFixed(2)} km</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Rata-rata konsumsi</span>
                <span className="metric-row-value">
                  {summary.latestAvgKmPerL ? `${summary.latestAvgKmPerL.toFixed(2)} km/L` : "—"}
                </span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Sisa bahan bakar</span>
                <span className="metric-row-value">{summary.estimatedRemainingLiters.toFixed(2)} L</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Estimasi jarak tempuh</span>
                <span className="metric-row-value">{summary.estimatedRemainingKm.toFixed(2)} km</span>
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">
              <h5>Status kendaraan</h5>
            </div>
            <div className="card-body d-flex flex-column gap-3">
              <div className="d-flex align-items-center gap-3">
                <span className="stat-icon tone-accent">
                  <i className="bi bi-bicycle" aria-hidden="true"></i>
                </span>
                <div>
                  <div className="fw-semibold">
                    {[summary.merk, summary.tipe].filter(Boolean).join(" ") || summary.name}
                  </div>
                  <div className="text-dim small">{summary.plateNumber}</div>
                </div>
              </div>
              <hr className="divider my-0" />
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-muted small">Pembaruan terakhir</span>
                <span className="small fw-semibold">{formatDateTime(summary.lastRecordedAt)}</span>
              </div>
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-muted small">Indikator bahan bakar</span>
                <span className="badge badge-soft-info">{summary.latestFuelBars} / 10 bar</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
