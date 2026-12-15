# 03. Engine Telemetry — Kalkulasi Deterministik Bensin & Efisiensi

## 3.1 File Implementasi
`src/services/telemetry.service.ts`

## 3.2 Input
- `prev`: snapshot sebelumnya pada trip_cycle yang sama
- `curr`: snapshot baru

## 3.3 Perhitungan Jarak Sesi (ΔTRIP)
```
ΔTRIP = max(0, TRIP_curr - TRIP_prev)
```
Jika `TRIP_curr < TRIP_prev` (karena reset manual/otomatis), buka `trip_cycle` baru.

## 3.4 Akumulasi Liter Sejak Reset
```
V_used_curr = TRIP_curr / AVG_curr
V_used_prev = TRIP_prev / AVG_prev
```

## 3.5 Pemakaian Liter Sesi Ini & Efisiensi Murni Sesi
```
ΔV = V_used_curr - V_used_prev
```

Jika `ΔV > 0.01` dan `ΔTRIP > 0`:
```
AVG_session = ΔTRIP / ΔV
```

Jika `ΔV <= 0.01`, set `session_avg_km_per_l = null` (hindari pembagian dengan nol atau lonjakan tak wajar).

## 3.6 Estimasi Sisa Bensin di Tangki
```
V_remaining = max(0, V_tank - V_used_curr)
```

Opsional: jika ada kalibrasi bar bensin, sertakan flag `is_calibrated_by_bar` bila terjadi diskrepansi besar antara estimasi liter dan sisa bar.

## 3.7 Estimasi Sisa Jarak
```
D_remaining = V_remaining × AVG_curr
```

## 3.8 Proyeksi Jadwal Isi Ulang Berikutnya
1. Hitung rata-rata jarak harian (`daily_avg_km`) dari riwayat snapshot harian (dengan fallback ke nilai konfigurasi harian jika data masih sedikit).
2. Simulasikan pertambahan jarak harian ke depan hingga `remaining_liters` menyentuh batas safety reserve (misalnya 1.5 liter atau sisa <= 2 bar).
3. Hasilkan objek proyeksi:
   - `estimated_refill_date`
   - `projected_trip_km`
   - `estimated_liters_needed`
   - `estimated_cost_idr` (menggunakan `last_known_fuel_price_idr`)

## 3.9 Edge Cases yang Harus Di-uji
| Kasus | Perilaku yang Diinginkan |
|-------|-------------------------|
| ΔV = 0 | session_avg_km_per_l = null |
| Reset TRIP | Buka trip_cycle baru |
| Sisa tangki menipis (<= safety reserve) | Trigger alert isi ulang |
| Odometer menurun | Tandai needs_review (kecuali override eksplisit) |
| Lonjakan harian melebihi batas wajar | Tandai needs_review |

## 3.10 Unit Test yang Diperlukan
- Uji kasus ΔV = 0
- Uji kasus reset TRIP
- Uji kasus sisa tangki menipis
- Uji kasus proyeksi tanggal isi ulang
- Uji kasus batas keausan komponen