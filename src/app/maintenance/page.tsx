"use client";

import { useState, useEffect, useTransition } from "react";
import { installComponent, getVehicleComponentWear } from "./actions";
import { listVehicles } from "../vehicles/actions";
import { getTemplates } from "../templates/actions";
import { vehicleLabel } from "@/lib/vehicle-label";
import { categoryLabel } from "@/lib/category-label";

const wearTone: Record<string, { badge: string; bar: string; label: string }> = {
  healthy: { badge: "badge-soft-success", bar: "bg-success", label: "Sehat" },
  warning: { badge: "badge-soft-warning", bar: "bg-warning", label: "Perhatian" },
  critical: { badge: "badge-soft-danger", bar: "bg-danger", label: "Kritis" },
  overdue: { badge: "badge-soft", bar: "bg-muted", label: "Terlambat" },
};

const wearGuide = [
  { status: "healthy", threshold: "Keausan < 70%", icon: "bi-check-circle", tone: "success" },
  { status: "warning", threshold: "Keausan ≥ 70%", icon: "bi-exclamation-triangle", tone: "warning" },
  { status: "critical", threshold: "Keausan ≥ 90%", icon: "bi-exclamation-octagon", tone: "danger" },
  { status: "overdue", threshold: "Keausan ≥ 100%", icon: "bi-x-octagon", tone: "muted" },
] as const;

interface Vehicle {
  id: string;
  name: string;
  merk: string;
  tipe: string;
  plate_number: string;
  current_odometer_km: string;
}

interface Template {
  id: string;
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
}

interface WearItem {
  installationId: string;
  templateId: string;
  componentName: string;
  category: string;
  installedOdometerKm: number;
  currentOdometerKm: number;
  intervalKm: number;
  intervalMonths: number;
  loadMultiplier: number;
  wearPercentage: number;
  wearStatus: "healthy" | "warning" | "critical" | "overdue";
  kmRemaining: number;
  nextDueOdometerKm: number;
  isDue: boolean;
  isOverdue: boolean;
}

export default function Maintenance() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [wearData, setWearData] = useState<WearItem[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [installOdometer, setInstallOdometer] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Fetch vehicles on mount
  useEffect(() => {
    async function fetchVehicles() {
      try {
        const data = await listVehicles();
        setVehicles(data);
        if (data.length > 0) {
          setSelectedVehicleId(data[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch vehicles:", err);
      }
    }
    fetchVehicles();
  }, []);

  // Fetch templates and wear data when vehicle changes
  useEffect(() => {
    if (!selectedVehicleId) {
      setTemplates([]);
      setWearData([]);
      return;
    }

    async function fetchData() {
      setLoading(true);
      try {
        const templateData = await getTemplates(selectedVehicleId);
        setTemplates(templateData);
        if (templateData.length > 0) {
          setSelectedTemplateId(templateData[0].id);
        }

        const wearDataResult = await getVehicleComponentWear(selectedVehicleId);
        setWearData(wearDataResult);
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [selectedVehicleId]);

  // Auto-fill odometer with vehicle's current odometer
  useEffect(() => {
    const vehicle = vehicles.find((v) => v.id === selectedVehicleId);
    if (vehicle) {
      setInstallOdometer(Number(vehicle.current_odometer_km).toFixed(2));
    }
  }, [selectedVehicleId, vehicles]);

  const handleInstall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId || !selectedTemplateId || !installOdometer) return;

    setInstalling(true);
    setMessage(null);

    try {
      const template = templates.find((t) => t.id === selectedTemplateId);
      const result = await installComponent({
        vehicleId: selectedVehicleId,
        templateId: selectedTemplateId,
        installedOdometerKm: parseFloat(installOdometer),
      });

      if (!result.success) {
        throw new Error(result.error || "Gagal memasang komponen");
      }

      setMessage({ type: "success", text: `Komponen "${template?.name}" berhasil dipasang. Jadwal ganti berikutnya: ${result.nextDueOdometerKm} km` });
      setInstallOdometer("");

      // Refresh wear data
      const wearDataResult = await getVehicleComponentWear(selectedVehicleId);
      setWearData(wearDataResult);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    } finally {
      setInstalling(false);
    }
  };

  const criticalCount = wearData.filter((w) => w.wearStatus === "critical").length;
  const warningCount = wearData.filter((w) => w.wearStatus === "warning").length;

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Memuat...</span>
        </div>
        <span className="loading-label">Memuat data perawatan…</span>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Perawatan</h1>
          <p className="page-subtitle">Pemantauan keausan komponen dan jadwal penggantian</p>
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
                <div className="stat-hint">Keausan ≥ 70%</div>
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
              <form onSubmit={handleInstall} className="row g-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="vehicle-select">
                    Kendaraan
                  </label>
                  <select
                    id="vehicle-select"
                    className="form-select"
                    value={selectedVehicleId}
                    onChange={(e) => setSelectedVehicleId(e.target.value)}
                    required
                    disabled={vehicles.length === 0}
                  >
                    {vehicles.length === 0 ? (
                      <option value="">Belum ada kendaraan - buat di halaman Kendaraan</option>
                    ) : (
                      vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {vehicleLabel(v)}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="template-select">
                    Template komponen
                  </label>
                  <select
                    id="template-select"
                    className="form-select"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    required
                    disabled={templates.length === 0}
                  >
                    {templates.length === 0 ? (
                      <option value="">Belum ada template untuk kendaraan ini</option>
                    ) : (
                      templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({categoryLabel(t.category)}) - {t.interval_km} km / {t.interval_months} bln
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="install-odometer">
                    Odometer saat pemasangan (km)
                  </label>
                  <input
                    id="install-odometer"
                    type="number"
                    step="0.01"
                    className="form-control"
                    value={installOdometer}
                    onChange={(e) => setInstallOdometer(e.target.value)}
                    required
                    min="0"
                  />
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-primary" disabled={installing || isPending || vehicles.length === 0 || templates.length === 0}>
                    {installing || isPending ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                        Memasang…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
                        Pasang komponen
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">
              <h5>Panduan status keausan</h5>
            </div>
            <div className="card-body">
              <div className="row g-2">
                {wearGuide.map((guide) => (
                  <div className="col-6" key={guide.status}>
                    <div className="wear-guide-card h-100">
                      <span className={`stat-icon tone-${guide.tone} wear-guide-icon`}>
                        <i className={`bi ${guide.icon}`} aria-hidden="true"></i>
                      </span>
                      <div className="mt-2">
                        <span className={`badge ${wearTone[guide.status].badge}`}>
                          {wearTone[guide.status].label}
                        </span>
                      </div>
                      <div className="text-dim small mt-1">{guide.threshold}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`alert ${message.type === "success" ? "alert-success" : "alert-danger"} alert-dismissible fade show mb-3`}
          role="alert"
        >
          <i
            className={`bi ${message.type === "success" ? "bi-check-circle" : "bi-exclamation-circle"} me-2`}
            aria-hidden="true"
          ></i>
          {message.text}
          <button type="button" className="btn-close" onClick={() => setMessage(null)} aria-label="Tutup"></button>
        </div>
      )}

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
              <p className="empty-state-text">Pilih kendaraan dan template, lalu pasang komponen baru melalui form di atas.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Komponen</th>
                    <th>Kategori</th>
                    <th>Keausan</th>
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
                          <span className="badge badge-soft">{categoryLabel(item.category)}</span>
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
