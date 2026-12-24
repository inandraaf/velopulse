# 04. Engine Maintenance — Keausan Komponen & Predictive Maintenance

## 4.1 File Implementasi
`src/services/maintenance.service.ts`

## 4.2 Model Data yang Digunakan
- `component_templates`: definisi interval penggantian per komponen
- `component_installations`: riwayat pemasangan komponen
- `maintenance_logs`: riwayat servis

## 4.3 Perhitungan Persentase Keausan
```
wear_percentage = (current_odometer_km - installed_odometer_km) / interval_km × 100%
```

Disesuaikan dengan `load_multiplier` dari template dan faktor beban/cuaca komuter.

## 4.4 Status Komponen
| Rentang wear_percentage | Badge Status | Aksi |
|------------------------|--------------|------|
| 0% - 60% | `bg-success` (Aman) | Tidak perlu aksi |
| 61% - 80% | `bg-warning` (Perhatian) | Siapkan penggantian |
| 81% - 100% | `bg-danger` (Segera ganti) | Ganti segera |
| > 100% | `bg-danger` (Terlambat) | Overdue, ganti segera |

## 4.5 Estimasi Tanggal Ganti Berikutnya
Berdasarkan:
- `next_due_odometer_km` dari component_installations
- `daily_avg_km` dari riwayat telemetri
- `interval_months` dari component_templates

## 4.6 Komponen yang Dipantau (MVP)
1. V-belt
2. Roller
3. Kampas rem (brake pads)
4. Coolant
5. Oli mesin

> **Catatan:** Busi tidak lagi dipantau karena motor injeksi modern tidak
> memakai busi konvensional sebagai item perawatan berkala. Template global
> `Busi` (kategori `ignition`) sudah dihapus dari seed dan database.

## 4.7 Maintenance Logs
Setiap servis dicatat dengan:
- `serviced_at`: waktu servis
- `odometer_km`: odometer saat servis
- `workshop_name`: nama bengkel
- `total_cost_idr`: total biaya
- `notes`: catatan tambahan
- `chiflow_sync_status`: status sinkronisasi ke Chiflow
- `idempotency_key`: kunci idempotensi

## 4.8 Unit Test yang Diperlukan
- Perhitungan wear percentage dengan berbagai interval
- Status komponen berdasarkan rentang wear percentage
- Estimasi tanggal ganti berikutnya
- Sinkronisasi maintenance_logs ke Chiflow dengan idempotency key