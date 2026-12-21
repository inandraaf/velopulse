# 11. Spesifikasi Penerima Data Chiflow (Chiflow Receiver Spec)

Dokumen ini menjelaskan kontrak API yang harus disediakan oleh **Chiflow** (proyek sendiri) agar VeloPulse dapat mengirim data transaksi BBM dan servis ke Chiflow. Dokumen ini ditulis dari sudut pandang VeloPulse sebagai pengirim, sehingga tim Chiflow dapat mengimplementasikan penerima sesuai spesifikasi di bawah.

## 11.1 Tujuan

VeloPulse mencatat snapshot spidometer, log pengisian BBM, dan log servis kendaraan. Data transaksi pengeluaran (BBM & servis) perlu disinkronkan ke Chiflow agar:

- Estimasi biaya BBM/servis dapat dicek terhadap saldo kantong/runway di Chiflow.
- Transaksi tercatat otomatis di Chiflow saat terjadi di VeloPulse.
- Bot Discord (Hermes) dapat menerima alert dari Chiflow berdasarkan data yang masuk.

## 11.2 Endpoint yang Harus Disediakan Chiflow

### A. Terima Transaksi (Wajib)

```
POST /api/v1/bot/ingest
Content-Type: application/json
Authorization: Bearer <CHIFLOW_API_KEY>
```

Endpoint ini menerima payload transaksi pengeluaran BBM atau servis dari VeloPulse.

### B. Ringkasan Runway (Opsional / Fase Lanjutan)

```
GET /api/v1/runway/summary
Authorization: Bearer <CHIFLOW_API_KEY>
```

Digunakan VeloPulse untuk membandingkan biaya BBM/servis dengan saldo kas/kantong operasional atau Safe-to-Spend di Chiflow sebelum merekomendasikan isi bensin/servis.

### C. Daftar Akun (Opsional, untuk pemetaan `account_id`)

```
GET /api/v1/bot/accounts
Authorization: Bearer <CHIFLOW_API_KEY>
```

Mengembalikan daftar akun Chiflow (`id`, `name`, `type`, `balance_idr`, `currency`, `is_excluded_from_runway`) agar pengirim dapat memilih `account_id` yang tepat.

### D. Daftar Transaksi (Opsional, untuk rekonsiliasi)

```
GET /api/v1/bot/transactions?range=today|7d|30d|month&limit=20
Authorization: Bearer <CHIFLOW_API_KEY>
```

Mengembalikan transaksi dalam rentang waktu tertentu beserta total pemasukan/pengeluaran.

## 11.3 Format Payload Request (`POST /api/v1/bot/ingest`)

Semua field wajib diisi kecuali ditandai opsional.

```json
{
  "idempotency_key": "velopulse:velopulse_fuel_log:abc123-def456",
  "source": "velopulse",
  "type": "expense",
  "amount_idr": 150000,
  "category": "fuel",
  "occurred_at": "2026-12-17T10:30:00Z",
  "notes": "BBM: Pertamax"
}
```

Contoh untuk transaksi maintenance:

```json
{
  "idempotency_key": "velopulse:velopulse_service_log:ghi789-jkl012",
  "source": "velopulse",
  "type": "expense",
  "amount_idr": 350000,
  "category": "maintenance",
  "occurred_at": "2026-12-15T08:00:00Z",
  "notes": "Servis: Bengkel Jaya"
}
```

### Tabel Field

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `idempotency_key` | string | Ya | Kunci deduplikasi. Format: `velopulse:<target>:<draft_id>`. |
| `source` | string | Ya | Enum `discord` \| `velopulse` \| `web` \| `auto_scheduler`. VeloPulse selalu mengirim `"velopulse"`. |
| `type` | string | Ya | `"expense"` atau `"income"`. VeloPulse selalu mengirim `"expense"`. |
| `amount_idr` | number | Ya | Jumlah uang dalam IDR, harus > 0. |
| `category` | string | Ya | Nama kategori Chiflow. VeloPulse mengirim `"fuel"` atau `"maintenance"`. |
| `occurred_at` | string (ISO 8601) | Ya | Waktu transaksi terjadi. |
| `notes` | string | Tidak | Catatan bebas (maks. 500 karakter). |
| `account_id` | string | Tidak | ID akun Chiflow. Bila kosong, Chiflow memakai akun operasional pertama yang tidak dikecualikan dari runway. |
| `user_id` / `user_email` / `discord_user_id` | string | Tidak | Identitas user Chiflow. Bila ketiganya kosong, Chiflow memakai user pertama (mode single-user). |

> **Catatan:** `vehicle_id`, `odometer_km`, `fuel_liters`, `currency`, dan `metadata` **tidak** dikirim oleh VeloPulse saat ini. Data kendaraan hanya tersimpan di sisi VeloPulse; Chiflow hanya menerima nilai uang, kategori, dan catatan.

## 11.4 Format Idempotency Key

Untuk mencegah duplikasi data saat retry, VeloPulse selalu menyertakan `idempotency_key` dengan format berikut:

| Tipe Transaksi | Format `idempotency_key` |
|----------------|--------------------------|
| Fuel log | `velopulse:velopulse_fuel_log:<draft_id>` |
| Maintenance log | `velopulse:velopulse_service_log:<draft_id>` |

**Persyaratan ke Chiflow:**
1. Terima `idempotency_key` sebagai kunci deduplikasi (kolom unik).
2. Jika kunci sudah pernah diproses, kembalikan respons sukses tanpa memproses ulang transaksi (idempotent).
3. Jika kunci baru, proses transaksi dan simpan kunci tersebut agar request duplikat berikutnya ditangani sebagai sudah diproses.

## 11.5 Format Respons

### Sukses — Transaksi Baru Diproses (201)

```json
{
  "status": "synced",
  "ledger_entry_id": "clx0abc123",
  "remaining_balance_idr": 1250000,
  "safe_to_spend_idr": 480000
}
```

### Sukses — Duplikat (200)

```json
{
  "status": "synced",
  "already_synced": true,
  "ledger_entry_id": "clx0abc123",
  "remaining_balance_idr": 1250000,
  "safe_to_spend_idr": 480000
}
```

### Gagal Validasi (400)

```json
{
  "error": "amount_idr harus lebih dari 0"
}
```

### Tidak Terautentikasi (401)

```json
{
  "error": "Unauthorized"
}
```

### Server Error (500)

```json
{
  "error": "Terjadi kesalahan internal pada Chiflow"
}
```

## 11.6 Autentikasi & Keamanan

VeloPulse mengirim request dengan header berikut:

| Header | Nilai | Keterangan |
|--------|-------|------------|
| `Authorization` | `Bearer <CHIFLOW_API_KEY>` | Wajib untuk semua endpoint `/api/v1/bot/*` dan `/api/v1/runway/*`. |

Nilai `CHIFLOW_API_KEY` harus disimpan di `.env` VeloPulse dan tidak boleh dikommit ke repository. Chiflow membandingkan token secara constant-time (`timingSafeEqual`); bila `BOT_API_KEY` belum diset di server Chiflow, endpoint membalas `500`.

## 11.7 Alur Sinkronisasi di VeloPulse (Referensi)

1. Hermes membuat draft (`POST /api/v1/bot/draft`), user memverifikasi, lalu `POST /api/v1/bot/draft/[id]/confirm`.
2. `confirm` menulis `fuel_logs` / `maintenance_logs` dengan `chiflow_sync_status = 'pending'`.
3. Bila `amount_idr > 0` dan kredensial Chiflow tersedia, VeloPulse langsung mengirim payload ke `POST /api/v1/bot/ingest` dengan `idempotency_key = velopulse:<target>:<draft_id>`.
4. Jika Chiflow membalas 2xx: update `chiflow_sync_status = 'synced'`; jika gagal: `failed`.
5. Baris `pending`/`failed` dicoba ulang oleh `POST /api/v1/cron/check` (header `x-cron-secret`) atau tombol "Sinkron Chiflow" di UI.

## 11.8 Catatan Implementasi

- Semua payload dikirim dalam format JSON dengan `Content-Type: application/json`.
- Timestamp menggunakan format ISO 8601 (UTC), contoh: `2026-12-17T10:30:00Z`.
- Chiflow disarankan untuk mencatat log setiap request masuk beserta `idempotency_key` untuk memudahkan debugging.
- Jika Chiflow sedang offline, VeloPulse akan menangani error secara graceful dan mencoba ulang sesuai kebijakan retry yang berlaku.

## 11.9 File Terkait di VeloPulse

| File | Peran |
|------|-------|
| `src/services/chiflow-bridge.service.ts` | Implementasi pengirim data ke Chiflow dari VeloPulse. |
| `docs/05-chiflow-integration.md` | Dokumentasi integrasi dua arah VeloPulse ↔ Chiflow. |
| `docs/06-api-specification.md` | Spesifikasi endpoint API VeloPulse (termasuk `POST /api/v1/telemetry/ingest`). |
| `.env` | Menyimpan `CHIFLOW_API_BASE_URL` dan `CHIFLOW_API_KEY` (gitignored). |
