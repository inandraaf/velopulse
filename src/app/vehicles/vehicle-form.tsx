"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createVehicle, updateVehicle, type VehicleListItem } from "./actions";

const EMPTY_FORM = {
  name: "",
  merk: "",
  tipe: "",
  plateNumber: "",
  tankCapacityLiters: "",
  fuelBarsMax: "10",
  currentOdometerKm: "0",
  lastKnownFuelPriceIdr: "0",
};

interface VehicleFormProps {
  vehicle: VehicleListItem | null;
  isCreateMode: boolean;
  vehicleOptions: { id: string; label: string }[];
}

export default function VehicleForm({ vehicle, isCreateMode, vehicleOptions }: VehicleFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState(() =>
    vehicle
      ? {
          name: vehicle.name || "",
          merk: vehicle.merk || "",
          tipe: vehicle.tipe || "",
          plateNumber: vehicle.plate_number || "",
          tankCapacityLiters: vehicle.tank_capacity_liters || "",
          fuelBarsMax: vehicle.fuel_bars_max?.toString() || "10",
          currentOdometerKm: vehicle.current_odometer_km || "0",
          lastKnownFuelPriceIdr: vehicle.last_known_fuel_price_idr || "0",
        }
      : EMPTY_FORM
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const payload = {
      name: form.name,
      merk: form.merk,
      tipe: form.tipe,
      plateNumber: form.plateNumber,
      tankCapacityLiters: parseFloat(form.tankCapacityLiters) || 0,
      fuelBarsMax: parseInt(form.fuelBarsMax) || 10,
      currentOdometerKm: parseFloat(form.currentOdometerKm) || 0,
      lastKnownFuelPriceIdr: parseFloat(form.lastKnownFuelPriceIdr) || 0,
    };

    try {
      if (vehicle) {
        const result = await updateVehicle(vehicle.id, payload);
        if (!result.success) {
          throw new Error(result.error || "Gagal menyimpan data kendaraan");
        }
        setMessage({ type: "success", text: "Data kendaraan berhasil disimpan" });
        router.refresh();
      } else {
        const result = await createVehicle(payload);
        if (!result.success) {
          throw new Error(result.error || "Gagal membuat kendaraan");
        }
        setMessage({ type: "success", text: "Kendaraan berhasil dibuat" });
        router.push(`/vehicles?vehicle_id=${result.vehicleId}`);
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {message && (
        <div
          className={`alert ${message.type === "success" ? "alert-success" : "alert-danger"} alert-dismissible fade show`}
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

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card">
            <div className="card-header">
              <h5>{isCreateMode ? "Tambah kendaraan baru" : "Pengaturan kendaraan"}</h5>
              {!isCreateMode && vehicleOptions.length > 1 && (
                <select
                  className="form-select form-select-sm"
                  style={{ maxWidth: 260 }}
                  value={vehicle?.id ?? ""}
                  onChange={(e) => router.push(`/vehicles?vehicle_id=${e.target.value}`)}
                  aria-label="Pilih kendaraan"
                >
                  {vehicleOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="card-body">
              <form onSubmit={handleSave} className="row g-3" noValidate>
                <div className="col-12">
                  <label className="form-label" htmlFor="name">
                    Nama kendaraan
                  </label>
                  <input
                    id="name"
                    type="text"
                    className="form-control"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Motor harian"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="merk">
                    Merk
                  </label>
                  <input
                    id="merk"
                    type="text"
                    className="form-control"
                    value={form.merk}
                    onChange={(e) => setForm({ ...form, merk: e.target.value })}
                    placeholder="Contoh: Honda"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="tipe">
                    Tipe
                  </label>
                  <input
                    id="tipe"
                    type="text"
                    className="form-control"
                    value={form.tipe}
                    onChange={(e) => setForm({ ...form, tipe: e.target.value })}
                    placeholder="Contoh: Beat"
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label" htmlFor="plateNumber">
                    Nomor polisi
                  </label>
                  <input
                    id="plateNumber"
                    type="text"
                    className="form-control"
                    value={form.plateNumber}
                    onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
                    placeholder="Contoh: B 1234 XYZ"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="tankCapacity">
                    Kapasitas tangki (liter)
                  </label>
                  <input
                    id="tankCapacity"
                    type="number"
                    step="0.01"
                    className="form-control"
                    value={form.tankCapacityLiters}
                    onChange={(e) => setForm({ ...form, tankCapacityLiters: e.target.value })}
                    placeholder="Contoh: 5.00"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="fuelBarsMax">
                    Maksimum bar bahan bakar
                  </label>
                  <input
                    id="fuelBarsMax"
                    type="number"
                    className="form-control"
                    value={form.fuelBarsMax}
                    onChange={(e) => setForm({ ...form, fuelBarsMax: e.target.value })}
                    placeholder="Contoh: 10"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="odometer">
                    Odometer saat ini (km)
                  </label>
                  <input
                    id="odometer"
                    type="number"
                    step="0.01"
                    className="form-control"
                    value={form.currentOdometerKm}
                    onChange={(e) => setForm({ ...form, currentOdometerKm: e.target.value })}
                    placeholder="Contoh: 0.00"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="fuelPrice">
                    Harga bahan bakar terakhir (Rp)
                  </label>
                  <input
                    id="fuelPrice"
                    type="number"
                    className="form-control"
                    value={form.lastKnownFuelPriceIdr}
                    onChange={(e) => setForm({ ...form, lastKnownFuelPriceIdr: e.target.value })}
                    placeholder="Contoh: 15000"
                  />
                </div>

                <div className="col-12 d-flex flex-wrap justify-content-end gap-2 pt-2">
                  <Link href="/" className="btn btn-outline-secondary">
                    Batal
                  </Link>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                        {isCreateMode ? "Membuat…" : "Menyimpan…"}
                      </>
                    ) : isCreateMode ? (
                      "Buat kendaraan"
                    ) : (
                      "Simpan perubahan"
                    )}
                  </button>
                </div>
              </form>
            </div>
            {vehicle && <div className="card-footer text-break">ID kendaraan: {vehicle.id}</div>}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card">
            <div className="card-header">
              <h5>Ringkasan</h5>
            </div>
            <div className="card-body">
              {!vehicle ? (
                <p className="text-dim mb-0">
                  Isi form di samping untuk menambahkan kendaraan baru. Setelah tersimpan, kendaraan
                  akan muncul di daftar dan bisa dipilih untuk diatur.
                </p>
              ) : (
                <>
                  <div className="metric-row">
                    <span className="metric-row-label">Nama</span>
                    <span className="metric-row-value">{vehicle.name || "—"}</span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-row-label">Model</span>
                    <span className="metric-row-value">
                      {[vehicle.merk, vehicle.tipe].filter(Boolean).join(" ") || "—"}
                    </span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-row-label">Nomor polisi</span>
                    <span className="metric-row-value">{vehicle.plate_number}</span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-row-label">Kapasitas tangki</span>
                    <span className="metric-row-value">
                      {Number(vehicle.tank_capacity_liters).toFixed(2)} L
                    </span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-row-label">Odometer</span>
                    <span className="metric-row-value">
                      {Number(vehicle.current_odometer_km).toFixed(2)} km
                    </span>
                  </div>
                  <div className="metric-row">
                    <span className="metric-row-label">Harga BBM terakhir</span>
                    <span className="metric-row-value">
                      Rp {Number(vehicle.last_known_fuel_price_idr).toLocaleString("id-ID")}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
