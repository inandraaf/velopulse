# 06. Spesifikasi Endpoint API & Halaman Web

## 6.1 API Routes

### POST /api/v1/telemetry/ingest
- Menerima payload snapshot spidometer, log BBM, atau log servis
- Terproteksi API key
- Menjalankan service deterministik
- Mengembalikan hasil terstruktur + sinkronisasi Chiflow
- Wajibkan idempotency key

### GET /api/v1/telemetry/summary
- Mengambil status motor terkini
- Metrik sesi terakhir
- Sisa bensin
- Proyeksi isi ulang
- Status kesehatan komponen
- Perbandingan kas dari Chiflow

### POST /api/v1/cron/check
- Mengecek ambang batas bensin/servis
- Mengembalikan daftar alert yang siap dikirim bot Discord

## 6.2 Halaman Web

### / — Telemetry & Fuel Runway Dashboard
- Card metrik AVG & TRIP terkini
- Efisiensi sesi terakhir
- Estimasi sisa liter & indikator bar tangki
- Alert proyeksi tanggal isi ulang berikutnya
- Ringkasan kas dari Chiflow
- Form input cepat berbasis Bootstrap

### /maintenance — Component Health & Service Logs
- Progress bar kesehatan tiap suku cadang
- Badge status keausan
- Estimasi km/tanggal ganti berikutnya
- Form & riwayat servis

### /logs — Snapshots & Fuel History
- Table-responsive histori snapshot spidometer
- Log BBM
- Filter status
- Badge status sinkronisasi ke Chiflow

## 6.3 Validasi Input (Zod)
Semua endpoint ingest wajib divalidasi menggunakan Zod schema sebelum diproses oleh service deterministik.