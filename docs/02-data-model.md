# 02. Model Data — PostgreSQL + Drizzle ORM

## 2.1 Tabel: vehicles
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| name | text | Nama kendaraan |
| plate_number | text | Nomor polisi |
| tank_capacity_liters | numeric | Kapasitas tangki dalam liter |
| fuel_bars_max | integer | Jumlah maksimal indikator bar tangki |
| current_odometer_km | numeric | Odometer terkini |
| last_known_fuel_price_idr | numeric | Harga BBM terakhir per liter (IDR) |
| chiflow_account_id | text (opsional) | ID akun Chiflow |
| created_at | timestamp | Waktu pembuatan |

## 2.2 Tabel: trip_cycles
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid | FK ke vehicles |
| started_at | timestamp | Waktu siklus dimulai |
| ended_at | timestamp (nullable) | Waktu siklus berakhir |
| start_odometer_km | numeric | Odometer saat siklus dimulai |
| latest_trip_km | numeric | Nilai TRIP terbaru |
| latest_avg_km_per_l | numeric | Nilai AVG terbaru |
| latest_fuel_bars | integer | Jumlah bar terbaru |
| status | text | `active` \| `reset` |

## 2.3 Tabel: telemetry_snapshots
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid | FK ke vehicles |
| trip_cycle_id | uuid | FK ke trip_cycles |
| recorded_at | timestamp | Waktu pencatatan |
| odometer_km | numeric | Nilai odometer |
| trip_km | numeric | Nilai TRIP |
| avg_km_per_l | numeric | Nilai AVG (km per liter) |
| fuel_bars | integer | Jumlah indikator bar |
| session_distance_km | numeric | Jarak sesi (ΔTRIP) |
| session_fuel_liters | numeric | Pemakaian liter sesi ini |
| session_avg_km_per_l | numeric (nullable) | Efisiensi murni sesi |
| estimated_remaining_liters | numeric | Estimasi sisa liter di tangki |
| estimated_remaining_km | numeric | Estimasi sisa jarak aman |
| source | text | Sumber input (web / discord-bot) |
| raw_input | jsonb | Input mentah untuk audit |
| idempotency_key | text (unique) | Kunci idempotensi |

## 2.4 Tabel: fuel_logs
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid | FK ke vehicles |
| trip_cycle_id | uuid | FK ke trip_cycles |
| filled_at | timestamp | Waktu pengisian |
| odometer_km | numeric | Odometer saat pengisian |
| liters | numeric | Jumlah liter diisi |
| price_per_liter_idr | numeric | Harga per liter (IDR) |
| total_cost_idr | numeric | Total biaya (IDR) |
| is_full_tank | boolean | Apakah tangki penuh |
| chiflow_sync_status | text | Status sinkronisasi Chiflow |
| idempotency_key | text (unique) | Kunci idempotensi |

## 2.5 Tabel: component_templates
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid (nullable) | FK ke vehicles; `NULL` bila template global |
| name | text | Nama komponen (V-belt, roller, kampas rem, dll.) |
| category | text | Kategori komponen |
| interval_km | numeric | Interval penggantian dalam km |
| interval_months | integer | Interval penggantian dalam bulan |
| load_multiplier | numeric | Multiplier beban berkendara |
| is_active | boolean | Apakah template aktif |
| is_global | boolean | `true` = berlaku untuk semua kendaraan (`vehicle_id` harus `NULL`) |

**Unique index (cegah duplikat):**
- `component_templates_global_uq` — `(name, category)` WHERE `is_global = true`
- `component_templates_vehicle_uq` — `(vehicle_id, name, category)` WHERE `vehicle_id IS NOT NULL`

**Aturan tampilan:** bila template global dan template khusus kendaraan punya
`name` + `category` yang sama, template khusus kendaraan yang dipakai
(`getTemplates()` melakukan dedupe), sehingga satu komponen tidak muncul dua kali.

## 2.6 Tabel: component_installations
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid | FK ke vehicles |
| template_id | uuid | FK ke component_templates |
| installed_at | timestamp | Waktu pemasangan |
| installed_odometer_km | numeric | Odometer saat pemasangan |
| next_due_odometer_km | numeric | Odometer berikutnya yang menjadi batas ganti |
| status | text | `active` \| `replaced` |

## 2.7 Tabel: maintenance_logs
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | uuid / serial | Primary key |
| vehicle_id | uuid | FK ke vehicles |
| serviced_at | timestamp | Waktu servis |
| odometer_km | numeric | Odometer saat servis |
| workshop_name | text | Nama bengkel |
| total_cost_idr | numeric | Total biaya servis (IDR) |
| notes | text | Catatan tambahan |
| chiflow_sync_status | text | Status sinkronisasi Chiflow |
| idempotency_key | text (unique) | Kunci idempotensi |

## 2.8 Relasi Antar Tabel
```
vehicles 1:N trip_cycles
vehicles 1:N telemetry_snapshots
vehicles 1:N fuel_logs
vehicles 1:N component_templates (hanya template non-global)
vehicles 1:N component_installations
vehicles 1:N maintenance_logs
trip_cycles 1:N telemetry_snapshots
trip_cycles 1:N fuel_logs
component_templates 1:N component_installations
```

## 2.9 Catatan Implementasi
- Semua kolom numerik yang melibatkan uang/liter menggunakan tipe `numeric` di PostgreSQL untuk presisi desimal yang aman.
- `idempotency_key` wajib unique pada `telemetry_snapshots`, `fuel_logs`, dan `maintenance_logs`.
- `chiflow_sync_status` digunakan untuk melacak status sinkronisasi ke Chiflow (`synced`, `failed`, `pending`).