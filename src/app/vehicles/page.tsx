"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const DEMO_VEHICLE_ID = "cb0c73eb-488f-4b43-8f01-9203fedd8e7e";

async function getFirstVehicleId(): Promise<string | null> {
  try {
    const res = await fetch("/api/vehicles/first", {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.id;
  } catch {
    return null;
  }
}

interface Vehicle {
  id: string;
  name: string;
  merk: string;
  tipe: string;
  plateNumber: string;
  tankCapacityLiters: number;
  fuelBarsMax: number;
  currentOdometerKm: number;
  lastKnownFuelPriceIdr: number;
  chiflowAccountId: string | null;
  createdAt: Date;
}

export default function VehiclesPage() {
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    name: "",
    merk: "",
    tipe: "",
    plateNumber: "",
    tankCapacityLiters: "",
    fuelBarsMax: "10",
    currentOdometerKm: "0",
    lastKnownFuelPriceIdr: "0",
    chiflowAccountId: "",
  });

  const loadVehicle = async () => {
    try {
      let res = await fetch(`/api/vehicles/${DEMO_VEHICLE_ID}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      
      // If demo vehicle not found, try to get the first vehicle
      if (!res.ok) {
        const firstRes = await fetch("/api/vehicles/first", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });
        if (firstRes.ok) {
          const firstData = await firstRes.json();
          res = await fetch(`/api/vehicles/${firstData.id}`, {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          });
        }
      }
      
      if (!res.ok) throw new Error("Gagal memuat data kendaraan");
      const data = await res.json();
      setVehicle(data);
      setForm({
        name: data.name || "",
        merk: data.merk || "",
        tipe: data.tipe || "",
        plateNumber: data.plateNumber || "",
        tankCapacityLiters: data.tankCapacityLiters?.toString() || "",
        fuelBarsMax: data.fuelBarsMax?.toString() || "10",
        currentOdometerKm: data.currentOdometerKm?.toString() || "0",
        lastKnownFuelPriceIdr: data.lastKnownFuelPriceIdr?.toString() || "0",
        chiflowAccountId: data.chiflowAccountId || "",
      });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial data fetch on mount; state updates happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadVehicle();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/vehicles/${DEMO_VEHICLE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          merk: form.merk,
          tipe: form.tipe,
          plateNumber: form.plateNumber,
          tankCapacityLiters: parseFloat(form.tankCapacityLiters) || 0,
          fuelBarsMax: parseInt(form.fuelBarsMax) || 10,
          currentOdometerKm: parseFloat(form.currentOdometerKm) || 0,
          lastKnownFuelPriceIdr: parseFloat(form.lastKnownFuelPriceIdr) || 0,
          chiflowAccountId: form.chiflowAccountId || null,
        }),
      });

      if (!res.ok) throw new Error("Gagal menyimpan data kendaraan");

      const updated = await res.json();
      setVehicle(updated);
      setMessage({ type: "success", text: "Data kendaraan berhasil disimpan" });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Terjadi kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Memuat...</span>
        </div>
        <span className="loading-label">Memuat data kendaraan…</span>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="card">
        <div className="empty-state">
          <span className="empty-state-icon">
            <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          </span>
          <p className="empty-state-title">Kendaraan tidak ditemukan</p>
          <p className="empty-state-text">Data kendaraan demo belum tersedia di database.</p>
          <Link href="/" className="btn btn-primary mt-3">
            Kembali ke dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pengaturan kendaraan</h1>
          <p className="page-subtitle">Atur detail kendaraan yang tampil di dashboard</p>
        </div>
        <Link href="/" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-2" aria-hidden="true"></i>
          Kembali
        </Link>
      </div>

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
              <h5>Detail kendaraan</h5>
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
                    Harga bahan bakar terakhir (IDR)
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

                <div className="col-12">
                  <label className="form-label" htmlFor="chiflowAccountId">
                    Chiflow Account ID
                  </label>
                  <input
                    id="chiflowAccountId"
                    type="text"
                    className="form-control"
                    value={form.chiflowAccountId}
                    onChange={(e) => setForm({ ...form, chiflowAccountId: e.target.value })}
                    placeholder="Opsional"
                  />
                  <div className="form-text">Dipakai untuk sinkronisasi data dari Chiflow.</div>
                </div>

                <div className="col-12 d-flex flex-wrap justify-content-end gap-2 pt-2">
                  <Link href="/" className="btn btn-outline-secondary">
                    Batal
                  </Link>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                        Menyimpan…
                      </>
                    ) : (
                      "Simpan perubahan"
                    )}
                  </button>
                </div>
              </form>
            </div>
            <div className="card-footer text-break">ID kendaraan: {vehicle.id}</div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card">
            <div className="card-header">
              <h5>Ringkasan</h5>
            </div>
            <div className="card-body">
              <div className="metric-row">
                <span className="metric-row-label">Nama</span>
                <span className="metric-row-value">{vehicle.name || "—"}</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Model</span>
                <span className="metric-row-value">
                  {vehicle.merk} {vehicle.tipe}
                </span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Nomor polisi</span>
                <span className="metric-row-value">{vehicle.plateNumber}</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Kapasitas tangki</span>
                <span className="metric-row-value">{vehicle.tankCapacityLiters} L</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Odometer</span>
                <span className="metric-row-value">{vehicle.currentOdometerKm.toFixed(2)} km</span>
              </div>
              <div className="metric-row">
                <span className="metric-row-label">Chiflow</span>
                <span className="metric-row-value">
                  {vehicle.chiflowAccountId ? (
                    <span className="badge badge-soft-success">Terhubung</span>
                  ) : (
                    <span className="badge badge-soft">Belum terhubung</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
