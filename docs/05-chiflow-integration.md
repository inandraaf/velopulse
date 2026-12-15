# 05. Integrasi Chiflow — Dua Arah (Two-Way Integration)

## 5.1 File Implementasi
`src/services/chiflow-bridge.service.ts`

## 5.2 Endpoint Chiflow yang Digunakan

### GET — Ringkasan Kas / Kantong Operasional
- Digunakan saat menghasilkan rekomendasi isi bensin/servis
- Membandingkan `estimated_cost_idr` dengan saldo kas/kantong operasional atau Safe-to-Spend
- Timeout singkat dengan graceful fallback jika Chiflow sedang offline

### POST /api/v1/bot/ingest — Sinkronisasi Transaksi
- Mengirim payload transaksi pengeluaran BBM/servis ke Chiflow
- Menggunakan `idempotency_key` yang sama (misal `velopulse:fuel:<id>` atau `discord:<message_id>`)
- Menyimpan status `synced` / `failed` pada log motor

## 5.3 Alur Sinkronisasi Transaksi
1. Simpan `fuel_logs` atau `maintenance_logs` ke database dengan `chiflow_sync_status = 'pending'`
2. Kirim payload ke Chiflow via `POST /api/v1/bot/ingest` dengan `idempotency_key`
3. Jika berhasil: update `chiflow_sync_status = 'synced'`
4. Jika gagal: update `chiflow_sync_status = 'failed'`, dapat dicoba ulang (retry)

## 5.4 Idempotency Key Format
| Tipe Transaksi | Format idempotency_key |
|----------------|----------------------|
| Fuel log | `velopulse:fuel:<id>` |
| Maintenance log | `velopulse:maintenance:<id>` |
| Discord message | `discord:<message_id>` |

## 5.5 Guardrail & Validasi
- Validasi schema masuk menggunakan Zod
- Tolak atau tandai `needs_review` jika `odometer_km < current_odometer_km` (kecuali override eksplisit)
- Wajibkan idempotency key untuk endpoint ingest bot agar pesan retry dari Discord tidak menggandakan data

## 5.6 Scheduler Endpoint
`POST /api/v1/cron/check`
- Mengecek ambang batas bensin/servis
- Mengembalikan daftar alert yang siap dikirim bot Discord
- Alert: sisa tangki <= safety reserve, komponen yang melebihi batas wear percentage