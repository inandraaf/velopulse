# 01. Ringkasan Produk & Tujuan — VeloPulse

## 1.1 Nama Produk
**VeloPulse** — Motorcycle Telemetry, Fuel Runway & Predictive Maintenance

## 1.2 Deskripsi Singkat
Aplikasi web full-stack untuk memantau telemetri perjalanan motor, estimasi sisa bensin & proyeksi jadwal isi ulang, keausan komponen (predictive maintenance), serta integrasi dua arah dengan Chiflow melalui bot Discord (Hermes Bot).

## 1.3 Stack Teknologi
| Komponen | Teknologi |
|----------|-----------|
| Framework | Next.js (App Router, TypeScript) |
| Database | PostgreSQL |
| ORM | Drizzle ORM + Drizzle Kit |
| Validasi | Zod |
| UI | Bootstrap 5.3 + Bootstrap Icons |
| Deployment | Docker (standalone output) + docker-compose |
| Integrasi | Chiflow API, Discord Bot (Hermes) |

## 1.4 Tujuan Utama
1. Menghitung efisiensi murni per sesi, estimasi liter tersisa di tangki, dan proyeksi waktu isi bensin berikutnya secara deterministik.
2. Memprediksi usia pakai suku cadang (V-belt, roller, kampas rem, coolant, oli, busi) berdasarkan jarak kumulatif dan faktor beban/cuaca komuter.
3. Menyambungkan data telemetri & pengeluaran motor ke Chiflow agar estimasi biaya BBM/servis dapat dicek terhadap saldo kantong/runway dan dicatat otomatis saat transaksi terjadi.

## 1.5 Ruang Lingkup (MVP vs Fase Lanjutan)

### In-Scope (MVP)
- Manajemen profil kendaraan (vehicles) dengan parameter tangki, fuel bar count, dan default safety reserve.
- Pencatatan snapshot spidometer & log pengisian BBM (telemetry_snapshots, fuel_logs) via web maupun endpoint bot Discord (POST /api/v1/telemetry/ingest).
- Engine deterministik (telemetry.service.ts) untuk perhitungan efisiensi sesi, sisa bensin, dan proyeksi isi ulang.
- Engine keausan komponen (maintenance.service.ts) berbasis component_templates, component_installations, dan maintenance_logs.
- Integrasi ke Chiflow: baca ringkasan kas via GET, kirim transaksi via POST /api/v1/bot/ingest dengan idempotency key.
- Scheduler endpoint (POST /api/v1/cron/check) untuk alert ambang batas tangki/servis.

### Out-of-Scope (Sementara di MVP)
- Pembacaan langsung CAN bus / OBD perangkat keras secara real-time.
- Multi-user atau manajemen hak akses banyak akun pengguna.
- Dashboard analitik peta GIS / rute spasial kompleks.

## 1.6 Prinsip Teknis Utama
- **Determinism First:** Semua kalkulasi wajib dihitung secara deterministik di `src/services/*` menggunakan tipe desimal/presisi yang aman. AI/LLM hanya berperan di tepi (ekstraksi data menjadi payload JSON tervalidasi Zod atau pemformatan pesan opsional) dan tidak mengarang atau menghitung ulang angka.
- **Atomic Mutations:** Penyimpanan snapshot, reset siklus TRIP, pencatatan pengisian BBM/servis, dan pemanggilan webhook ke Chiflow harus menangani idempotency dan kegagalan parsial secara eksplisit.
- **SSR-safe Bootstrap:** JavaScript bundle Bootstrap dimuat secara SSR-safe di dalam komponen klien ("use client") menggunakan useEffect.