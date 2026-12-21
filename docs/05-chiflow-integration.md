# 05. Integrasi Chiflow — Satu Arah (VeloPulse → Chiflow)

## 5.1 File Implementasi
`src/services/chiflow-bridge.service.ts`

## 5.2 Endpoint Chiflow yang Digunakan

### POST /api/v1/bot/ingest — Sinkronisasi Transaksi (wajib)
- Mengirim payload transaksi pengeluaran BBM/servis ke Chiflow
- Header: `Authorization: Bearer <CHIFLOW_API_KEY>`
- Body: `{ idempotency_key, source: "velopulse", type: "expense", amount_idr, category: "fuel" | "maintenance", occurred_at, notes? }`
- Menyimpan status `synced` / `failed` pada log motor

### GET /api/v1/runway/summary — Ringkasan Runway (opsional, fase lanjutan)
- Membandingkan biaya BBM/servis dengan Safe-to-Spend di Chiflow
- Header: `Authorization: Bearer <CHIFLOW_API_KEY>`
- Belum dipakai oleh kode saat ini; VeloPulse hanya **mengirim** data

> VeloPulse **tidak** menarik data dari Chiflow. Kolom `chiflow_account_id` sudah dihapus dari schema.

## 5.3 Alur Sinkronisasi Transaksi
1. Hermes membuat draft (`POST /api/v1/bot/draft`) → user verifikasi → `POST /api/v1/bot/draft/[id]/confirm`
2. `confirm` menulis `fuel_logs` / `maintenance_logs` dengan `chiflow_sync_status = 'pending'`
3. Bila `amount_idr > 0` dan kredensial Chiflow tersedia, payload dikirim ke `POST /api/v1/bot/ingest`
4. Jika berhasil: update `chiflow_sync_status = 'synced'`; jika gagal: `failed`
5. Retry lewat `POST /api/v1/cron/check` (header `x-cron-secret`) atau tombol "Sinkron Chiflow" di UI

## 5.4 Idempotency Key Format
| Tipe Transaksi | Format idempotency_key |
|----------------|----------------------|
| Fuel log | `velopulse:velopulse_fuel_log:<draft_id>` |
| Maintenance log | `velopulse:velopulse_service_log:<draft_id>` |
| Draft Hermes | `discord:<interaction_id>` |

## 5.5 Guardrail & Validasi
- Validasi schema masuk menggunakan Zod
- Tolak atau tandai `needs_review` jika `odometer_km < current_odometer_km` (kecuali override eksplisit)
- Wajibkan idempotency key untuk endpoint ingest bot agar pesan retry dari Discord tidak menggandakan data
- `amount_idr <= 0` tidak dikirim ke Chiflow (status tetap `pending`)

## 5.6 Scheduler Endpoint
`POST /api/v1/cron/check`
- Memproses antrean sinkronisasi Chiflow yang masih `pending`/`failed` (`processPendingSync()`)
- Header `x-cron-secret` harus sama dengan `CRON_SECRET` bila env tersebut diset
- Mengembalikan `{ success, processed, succeeded, failed, errors }`