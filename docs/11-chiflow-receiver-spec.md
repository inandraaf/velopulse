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

### B. Ringkasan Kantong Operasional (Opsional / Fase Lanjutan)

```
GET /api/v1/wallet/summary
Authorization: Bearer <CHIFLOW_API_KEY>
```

Digunakan VeloPulse untuk membandingkan `estimated_cost_idr` dengan saldo kas/kantong operasional atau Safe-to-Spend di Chiflow sebelum merekomendasikan isi bensin/servis.

## 11.3 Format Payload Request (`POST /api/v1/bot/ingest`)

Semua field wajib diisi kecuali ditandai opsional.

```json
{
  "idempotency_key": "velopulse:fuel:abc123-def456",
  "transaction_type": "fuel",
  "vehicle_id": "veh-001",
  "amount_idr": 150000,
  "currency": "IDR",
  "occurred_at": "2026-12-17T10:30:00Z",
  "odometer_km": 22400,
  "fuel_liters": 5.0,
  "source": "velopulse",
  "metadata": {
    "vehicle_plate": "B 1234 XYZ",
    "station_name": "SPBU Pertamina",
    "fuel_type": "Pertamax"
  }
}
```

Contoh untuk transaksi maintenance:

```json
{
  "idempotency_key": "velopulse:maintenance:ghi789-jkl012",
  "transaction_type": "maintenance",
  "vehicle_id": "veh-001",
  "amount_idr": 350000,
  "currency": "IDR",
  "occurred_at": "2026-12-15T08:00:00Z",
  "odometer_km": 22000,
  "source": "velopulse",
  "metadata": {
    "service_type": "ganti_oli",
    "workshop_name": "Bengkel Jaya",
    "component_replaced": "oli mesin + filter oli"
  }
}
```

### Tabel Field

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `idempotency_key` | string | Ya | Kunci deduplikasi. Format: `velopulse:fuel:<id>` atau `velopulse:maintenance:<id>`. |
| `transaction_type` | string | Ya | `"fuel"` atau `"maintenance"`. |
| `vehicle_id` | string | Ya | ID kendaraan di VeloPulse. |
| `amount_idr` | integer | Ya | Jumlah uang dalam IDR (tanpa koma/titik). |
| `currency` | string | Ya | `"IDR"`. |
| `occurred_at` | string (ISO 8601) | Ya | Waktu transaksi terjadi. |
| `odometer_km` | number | Ya | Bacaan odometer saat transaksi. |
| `fuel_liters` | number | Tidak (hanya fuel) | Jumlah liter BBM yang diisi. |
| `source` | string | Ya | Selalu `"velopulse"`. |
| `metadata` | object | Tidak | Data tambahan bebas (plat nomor, bengkel, tipe BBM, dll). |

## 11.4 Format Idempotency Key

Untuk mencegah duplikasi data saat retry, VeloPulse selalu menyertakan `idempotency_key` dengan format berikut:

| Tipe Transaksi | Format `idempotency_key` |
|----------------|--------------------------|
| Fuel log | `velopulse:fuel:<id>` |
| Maintenance log | `velopulse:maintenance:<id>` |

**Persyaratan ke Chiflow:**
1. Terima `idempotency_key` sebagai kunci deduplikasi.
2. Jika kunci sudah pernah diproses, kembalikan respons sukses tanpa memproses ulang transaksi (idempotent).
3. Jika kunci baru, proses transaksi dan simpan kunci tersebut agar request duplikat berikutnya ditangani sebagai sudah diproses.

## 11.5 Format Respons

### Sukses — Transaksi Baru Diproses (200 / 201)

```json
{
  "status": "synced",
  "chiflow_transaction_id": "chf_abc123",
  "idempotency_key": "velopulse:fuel:abc123-def456"
}
```

### Sukses — Duplikat (200)

```json
{
  "status": "already_synced",
  "chiflow_transaction_id": "chf_abc123",
  "idempotency_key": "velopulse:fuel:abc123-def456"
}
```

### Gagal Validasi (400)

```json
{
  "status": "error",
  "error": "invalid_payload",
  "message": "odometer_km harus lebih besar dari 0"
}
```

### Server Error (500)

```json
{
  "status": "error",
  "error": "internal_server_error",
  "message": "Terjadi kesalahan internal pada Chiflow"
}
```

## 11.6 Autentikasi & Keamanan

VeloPulse mengirim request dengan header autentikasi. Pilih salah satu opsi berikut di sisi Chiflow:

| Opsi | Header | Keterangan |
|------|--------|------------|
| API Key (Bearer) | `Authorization: Bearer <CHIFLOW_API_KEY>` | Disarankan untuk integrasi server-to-server. |
| API Key (Custom) | `X-API-Key: <CHIFLOW_API_KEY>` | Alternatif jika Bearer tidak diinginkan. |

Nilai `CHIFLOW_API_KEY` harus disimpan di `.env` VeloPulse dan tidak boleh dikommit ke repository.

## 11.7 Alur Sinkronisasi di VeloPulse (Referensi)

1. Simpan `fuel_logs` atau `maintenance_logs` ke database VeloPulse dengan `chiflow_sync_status = 'pending'`.
2. Kirim payload ke Chiflow via `POST /api/v1/bot/ingest` dengan `idempotency_key`.
3. Jika Chiflow mengembalikan `synced` atau `already_synced`: update `chiflow_sync_status = 'synced'`.
4. Jika gagal: update `chiflow_sync_status = 'failed'`, dan VeloPulse akan mencoba ulang (retry) nanti.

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
