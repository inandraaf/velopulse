# 09. Kriteria Selesai — Acceptance Criteria

## 9.1 Database & Migration
- [ ] Migrasi Drizzle berjalan bersih di PostgreSQL tanpa error
- [ ] Seed data awal kendaraan + komponen berhasil diimpor
- [ ] Semua tabel memiliki idempotency_key yang unique pada telemetry_snapshots, fuel_logs, maintenance_logs

## 9.2 Unit Test
- [ ] Perhitungan efisiensi sesi (ΔV = 0, ΔV > 0.01, pembagian dengan nol)
- [ ] Estimasi sisa bensin di tangki (V_remaining, batas safety reserve)
- [ ] Proyeksi jadwal isi ulang (estimated_refill_date, projected_trip_km, estimated_liters_needed, estimated_cost_idr)
- [ ] Keausan komponen (wear percentage, status badge, estimasi tanggal ganti)
- [ ] Semua edge case lolos (reset TRIP, odometer menurun, lonjakan harian)

## 9.3 Idempotency
- [ ] Mengirim payload snapshot atau log BBM secara berulang dengan idempotency_key yang sama tidak menggandakan data
- [ ] Transaksi di Chiflow tidak digandakan saat retry dari Discord
- [ ] chiflow_sync_status terupdate dengan benar (synced / failed / pending)

## 9.4 Build & Type Check
- [ ] `next typegen` berhasil tanpa error
- [ ] `tsc --noEmit` berhasil tanpa error
- [ ] `next build` sukses tanpa error

## 9.5 API Endpoints
- [ ] `POST /api/v1/telemetry/ingest` menerima payload, menjalankan service deterministik, dan mengembalikan hasil terstruktur
- [ ] `GET /api/v1/telemetry/summary` mengambil status motor terkini, metrik sesi, sisa bensin, proyeksi, kesehatan komponen, dan perbandingan kas Chiflow
- [ ] `POST /api/v1/cron/check` mengecek ambang batas dan mengembalikan daftar alert

## 9.6 UI
- [ ] Halaman `/` menampilkan card metrik AVG & TRIP, efisiensi sesi, estimasi sisa liter, indikator bar, alert proyeksi, ringkasan kas Chiflow, dan form input cepat
- [ ] Halaman `/maintenance` menampilkan progress bar kesehatan komponen, badge status, estimasi km/tanggal ganti, dan form & riwayat servis
- [ ] Halaman `/logs` menampilkan table-responsive histori snapshot, log BBM, filter status, dan badge status sinkronisasi Chiflow
- [ ] Tema gelap/terang berfungsi melalui data-bs-theme
- [ ] Komponen Bootstrap (modal, collapse, dropdown) tidak memicu error saat SSR