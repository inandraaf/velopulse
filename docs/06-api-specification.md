# 06. Spesifikasi Endpoint API & Halaman Web

## 6.1 API Routes

### Autentikasi

| Grup endpoint | Header wajib |
|---------------|--------------|
| `/api/v1/telemetry/*` | `Authorization: Bearer <BOT_API_KEY>` |
| `/api/v1/bot/*` | `Authorization: Bearer <BOT_API_KEY>` |
| `/api/v1/cron/check` | `x-cron-secret: <CRON_SECRET>` (opsional; hanya dicek bila `CRON_SECRET` diset) |

Bila `BOT_API_KEY` belum diset di server, endpoint telemetry/bot membalas `500`; bila header hilang atau token salah, membalas `401`.

### POST /api/v1/telemetry/ingest
- Menerima snapshot telemetri (spidometer) — **bukan** log BBM/servis
- Terproteksi `Authorization: Bearer <BOT_API_KEY>`
- Body (camelCase, semua wajib): `vehicleId` (uuid), `tripCycleId` (uuid), `odometerKm`, `tripKm`, `avgKmPerL`, `fuelBars` (0–100), `idempotencyKey`; opsional `source`, `rawInput`
- Menjalankan service deterministik
- Mengembalikan `{ success, snapshotId, calculation }` (201)
- Wajibkan idempotency key

### GET /api/v1/telemetry/summary
- Terproteksi `Authorization: Bearer <BOT_API_KEY>`
- Query param: `?vehicleId=<uuid>` (wajib)
- Mengembalikan `{ success, data }` dengan `name`, `plateNumber`, `currentOdometerKm`, `latestTripKm`, `latestAvgKmPerL`, `estimatedRemainingLiters`, `estimatedRemainingKm`

### POST /api/v1/bot/draft
- Membuat draft HITL (`pending_ingests`) dengan TTL 24 jam
- Terproteksi `Authorization: Bearer <BOT_API_KEY>`
- Body: `idempotency_key`, `source`, `target` (`velopulse_fuel_log` | `velopulse_service_log` | `velopulse_telemetry`), `parsed_payload`, opsional `raw_input`, `discord_channel_id`, `discord_message_id`
- Mengembalikan `{ draft_id, status, summary_preview, parsed_payload, expires_at }`

### PATCH /api/v1/bot/draft/[id]
- Mengubah `parsed_payload` draft selama status masih `pending` (409 bila bukan, 410 bila kedaluwarsa)
- Mengembalikan `{ draft_id, status, summary_preview, parsed_payload, expires_at }`

### GET /api/v1/bot/draft/[id]
- Mengambil detail draft berdasarkan ID (status, `parsed_payload`, `expires_at`, dll.)
- Terproteksi `Authorization: Bearer <BOT_API_KEY>`
- Digunakan Hermes untuk memastikan draft masih `pending` dan belum expired sebelum konfirmasi
- Mengembalikan `{ draft_id, idempotency_key, source, target, status, raw_input, discord_channel_id, discord_message_id, parsed_payload, expires_at, created_at, updated_at, is_expired }`

### POST /api/v1/bot/draft/[id]/confirm
- Commit draft ke tabel domain (fuel log / maintenance log / telemetry snapshot)
- Untuk `velopulse_fuel_log` dan `velopulse_service_log` dengan `amount_idr > 0`, otomatis memicu sinkronisasi ke Chiflow (`POST /api/v1/bot/ingest`)
- Mengembalikan `{ draft_id, status, entity_id, target, chiflow_sync }`

### POST /api/v1/bot/draft/[id]/cancel
- Membatalkan draft yang masih `pending`

### POST /api/v1/cron/check
- Memproses antrean sinkronisasi Chiflow yang masih `pending` (`processPendingSync()`)
- Header `x-cron-secret` harus sama dengan `CRON_SECRET` bila env tersebut diset
- Mengembalikan `{ success, processed, succeeded, failed, errors }`

## 6.2 Halaman Web

### / — Telemetry & Fuel Runway Dashboard
- Card metrik AVG & TRIP terkini
- Efisiensi sesi terakhir
- Estimasi sisa liter & indikator bar tangki
- Alert proyeksi tanggal isi ulang berikutnya
- Pemilih kendaraan (`?vehicle_id=`) bila lebih dari satu kendaraan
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