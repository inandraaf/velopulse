"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { createTemplate, updateTemplate, deleteTemplate, getTemplates } from "./actions";
import VehicleSwitcher from "@/components/vehicle-switcher";
import { COMPONENT_CATEGORIES, categoryLabel } from "@/lib/category-label";

interface Vehicle {
  id: string;
  name: string;
  merk: string;
  tipe: string;
  plate_number: string;
}

interface Template {
  id: string;
  vehicle_id: string | null;
  name: string;
  category: string;
  interval_km: number;
  interval_months: number;
  load_multiplier: number;
  is_active: boolean;
  is_global: boolean;
}

interface FormData {
  name: string;
  category: string;
  interval_km: string;
  interval_months: string;
  load_multiplier: string;
}

export default function TemplatesClient({
  initialVehicles,
  initialTemplates,
  initialSelectedVehicleId,
}: {
  initialVehicles: Vehicle[];
  initialTemplates: Template[];
  initialSelectedVehicleId: string;
}) {
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialVehicles);
  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(initialSelectedVehicleId);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>({
    name: "",
    category: "engine",
    interval_km: "",
    interval_months: "",
    load_multiplier: "1.0",
  });
  const [isGlobal, setIsGlobal] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Sync state when props change (e.g. switching vehicle via URL)
  useEffect(() => {
    setVehicles(initialVehicles);
    setSelectedVehicleId(initialSelectedVehicleId);
  }, [initialVehicles, initialSelectedVehicleId]);

  // Fetch templates when vehicle changes
  useEffect(() => {
    refreshTemplates(selectedVehicleId);
  }, [selectedVehicleId]);

  const refreshTemplates = async (vehicleId: string) => {
    if (!vehicleId) {
      setTemplates([]);
      return;
    }
    setLoading(true);
    try {
      const data = await getTemplates(vehicleId);
      setTemplates(data);
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (template: Template) => {
    setEditingId(template.id);
    setForm({
      name: template.name,
      category: template.category,
      interval_km: template.interval_km.toString(),
      interval_months: template.interval_months.toString(),
      load_multiplier: template.load_multiplier.toFixed(2),
    });
    setIsGlobal(!!template.is_global);
  };

  const handleCancel = () => {
    setEditingId(null);
    setForm({ name: "", category: "engine", interval_km: "", interval_months: "", load_multiplier: "1.0" });
    setIsGlobal(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId) return;

    setSaving(true);
    setMessage(null);

    const formData = {
      name: form.name,
      category: form.category,
      interval_km: parseFloat(form.interval_km),
      interval_months: parseInt(form.interval_months),
      load_multiplier: parseFloat(form.load_multiplier),
      is_global: isGlobal,
    };

    try {
      let result;
      if (editingId) {
        result = await updateTemplate(editingId, selectedVehicleId, formData);
      } else {
        result = await createTemplate(selectedVehicleId, formData);
      }

      if (!result.success) {
        throw new Error(result.error || "Gagal menyimpan template");
      }

      setMessage({ type: "success", text: editingId ? "Template diperbarui" : "Template dibuat" });
      handleCancel();

      // Refresh templates
      await refreshTemplates(selectedVehicleId);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Yakin ingin menghapus template ini?")) return;

    setMessage(null);
    try {
      const result = await deleteTemplate(id, selectedVehicleId);

      if (!result.success) {
        throw new Error(result.error || "Gagal menghapus template");
      }

      setMessage({ type: "success", text: "Template dihapus" });
      setTemplates(templates.filter((t) => t.id !== id));
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    }
  };

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Template Komponen</h1>
          <p className="page-subtitle">Kelola jadwal perawatan berkala per kendaraan</p>
        </div>
        <Link href="/vehicles" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-2" aria-hidden="true"></i>
          Kembali ke Kendaraan
        </Link>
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

      <VehicleSwitcher
        vehicles={vehicles}
        selectedId={selectedVehicleId}
        basePath="/templates"
        label="Kendaraan untuk template"
      />

      {vehicles.length === 0 && (
        <div className="alert alert-warning mb-3" role="alert">
          Belum ada kendaraan. <Link href="/vehicles">Buat kendaraan dulu</Link>.
        </div>
      )}

      {selectedVehicle && (
        <div className="row g-3">
          {/* Form Panel */}
          <div className="col-lg-5">
            <div className="card h-100">
              <div className="card-header">
                <h5>{editingId ? "Ubah Template" : "Tambah Template Baru"}</h5>
              </div>
              <div className="card-body">
                <form onSubmit={handleSubmit} className="row g-3" noValidate>
                  <div className="col-12">
                    <label className="form-label" htmlFor="name">Nama Komponen *</label>
                    <input
                      id="name"
                      type="text"
                      className="form-control"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Contoh: Oli Mesin, Kampas Rem Depan, V-belt"
                      required
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label" htmlFor="category">Kategori *</label>
                    <select
                      id="category"
                      className="form-select"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      required
                    >
                      {COMPONENT_CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label" htmlFor="interval_km">Interval Jarak (km) *</label>
                    <input
                      id="interval_km"
                      type="number"
                      step="100"
                      min="100"
                      className="form-control"
                      value={form.interval_km}
                      onChange={(e) => setForm({ ...form, interval_km: e.target.value })}
                      placeholder="Contoh: 5000"
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label" htmlFor="interval_months">Interval Waktu (bulan) *</label>
                    <input
                      id="interval_months"
                      type="number"
                      min="1"
                      className="form-control"
                      value={form.interval_months}
                      onChange={(e) => setForm({ ...form, interval_months: e.target.value })}
                      placeholder="Contoh: 6"
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label" htmlFor="load_multiplier">Faktor Beban *</label>
                    <input
                      id="load_multiplier"
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="5"
                      className="form-control"
                      value={form.load_multiplier}
                      onChange={(e) => setForm({ ...form, load_multiplier: e.target.value })}
                      placeholder="1.0"
                      required
                    />
                    <div className="form-text">
                      1.0 = normal, &gt;1.0 = cepat aus (contoh: 1.4 untuk oli mesin)
                    </div>
                  </div>

                  <div className="col-12">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        id="is_global"
                        type="checkbox"
                        checked={isGlobal}
                        onChange={(e) => setIsGlobal(e.target.checked)}
                      />
                      <label className="form-check-label" htmlFor="is_global">
                        Template Global (tersedia untuk semua kendaraan)
                      </label>
                    </div>
                  </div>

                  <div className="col-12 d-flex flex-wrap justify-content-end gap-2 pt-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={handleCancel}
                      disabled={!editingId}
                    >
                      Batal
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={saving || isPending || !selectedVehicleId}>
                      {saving || isPending ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                          Menyimpan…
                        </>
                      ) : editingId ? (
                        "Perbarui Template"
                      ) : (
                        <>
                          <i className="bi bi-plus-circle me-2" aria-hidden="true"></i>
                          Buat Template
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Templates List Panel */}
          <div className="col-lg-7">
            <div className="card h-100">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5>Daftar Template — {selectedVehicle.name}</h5>
                <span className="badge badge-soft">{templates.length} template</span>
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="loading-screen p-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Memuat...</span>
                    </div>
                  </div>
                ) : templates.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon">
                      <i className="bi bi-gear" aria-hidden="true"></i>
                    </span>
                    <p className="empty-state-title">Belum ada template</p>
                    <p className="empty-state-text">Tambah template pertama melalui form di sebelah kiri.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Nama</th>
                          <th>Kategori</th>
                          <th className="text-center">Interval</th>
                          <th className="text-center">Faktor Beban</th>
                          <th className="text-center" style={{ width: "100px" }}>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {templates.map((t) => (
                          <tr key={t.id}>
                            <td>
                              <span className="fw-semibold">{t.name}</span>
                              {t.is_global && (
                                <span className="badge badge-soft-info ms-2" title="Template Global">
                                  <i className="bi bi-globe me-1" aria-hidden="true"></i>
                                  Global
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="badge badge-soft">{categoryLabel(t.category)}</span>
                            </td>
                            <td className="text-center cell-num">
                              {t.interval_km.toLocaleString()} km / {t.interval_months} bln
                            </td>
                            <td className="text-center cell-num">
                              {t.load_multiplier.toFixed(1)}x
                            </td>
                            <td className="text-center">
                              <div className="btn-group btn-group-sm">
                                <button
                                  className="btn btn-outline-primary"
                                  onClick={() => handleEdit(t)}
                                  title="Ubah"
                                >
                                  <i className="bi bi-pencil" aria-hidden="true"></i>
                                </button>
                                <button
                                  className="btn btn-outline-danger"
                                  onClick={() => handleDelete(t.id)}
                                  title="Hapus"
                                >
                                  <i className="bi bi-trash" aria-hidden="true"></i>
                                </button>
                              </div>
                            </td>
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
      )}
    </>
  );
}