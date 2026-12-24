# Log Perubahan & Progres Pengerjaan — VeloPulse

## 2026-12-15 — Inisialisasi Dokumen PRD

### Dokumen yang Dibuat
| File | Deskripsi | Status |
|------|-----------|--------|
| `docs/01-prd-summary.md` | Ringkasan produk & tujuan | Selesai |
| `docs/02-data-model.md` | Model data PostgreSQL + Drizzle | Selesai |
| `docs/03-telemetry-engine.md` | Engine telemetry — kalkulasi deterministik | Selesai |
| `docs/04-maintenance-engine.md` | Engine maintenance — keausan komponen | Selesai |
| `docs/05-chiflow-integration.md` | Integrasi dua arah Chiflow | Selesai |
| `docs/06-api-specification.md` | Spesifikasi endpoint API & halaman web | Selesai |
| `docs/07-ui-specification.md` | Spesifikasi UI Bootstrap 5.3 | Selesai |
| `docs/08-milestone-breakdown.md` | Panduan eksekusi milestone | Selesai |
| `docs/09-acceptance-criteria.md` | Kriteria selesai | Selesai |
| `docs/PROGRESS_LOG.md` | Log perubahan & progres | Selesai |

## 2026-12-15 — Milestone 1 Selesai: Foundation & Schema

### Dokumen yang Dibuat
| File | Deskripsi | Status |
|------|-----------|--------|
| `docs/01-prd-summary.md` | Ringkasan produk & tujuan | Selesai |
| `docs/02-data-model.md` | Model data PostgreSQL + Drizzle | Selesai |
| `docs/03-telemetry-engine.md` | Engine telemetry — kalkulasi deterministik | Selesai |
| `docs/04-maintenance-engine.md` | Engine maintenance — keausan komponen | Selesai |
| `docs/05-chiflow-integration.md` | Integrasi dua arah Chiflow | Selesai |
| `docs/06-api-specification.md` | Spesifikasi endpoint API & halaman web | Selesai |
| `docs/07-ui-specification.md` | Spesifikasi UI Bootstrap 5.3 | Selesai |
| `docs/08-milestone-breakdown.md` | Panduan eksekusi milestone | Selesai |
| `docs/09-acceptance-criteria.md` | Kriteria selesai | Selesai |
| `docs/10-hermes-discord-bot.md` | Panduan integrasi Hermes Bot Discord | Selesai |
| `docs/11-chiflow-receiver-spec.md` | Spesifikasi penerima data Chiflow (kontrak API untuk VeloPulse) | Selesai |
| `docs/PROGRESS_LOG.md` | Log perubahan & progres | Selesai |

### Milestone 1 — Foundation & Schema (Selesai)
| Tugas | Detail | Status |
|-------|--------|--------|
| Inisialisasi Next.js App Router + TypeScript | Next.js 16.5.1, App Router, src-dir, Tailwind CSS | Selesai |
| Install dependencies | drizzle-orm, drizzle-kit, pg, zod, bootstrap, bootstrap-icons, @types/pg | Selesai |
| Setup `src/db/schema.ts` | 7 tabel: vehicles, trip_cycles, telemetry_snapshots, fuel_logs, component_templates, component_installations, maintenance_logs | Selesai |
| Setup `src/db/index.ts` | Drizzle instance dengan pg Pool, DATABASE_URL | Selesai |
| Setup `src/lib/math.ts` | Helper presisi angka: safeDivide, calculateDeltaTrip, calculateFuelUsed, calculateSessionAvg, calculateRemainingLiters, calculateRemainingKm, calculateWearPercentage, formatNumber, formatIdr, roundPrecision | Selesai |
| Setup `drizzle.config.ts` | Konfigurasi Drizzle Kit untuk PostgreSQL | Selesai |
| Setup `src/db/seed.ts` | Seed data kendaraan + 7 component templates | Selesai |
| Setup `.env` dan `.env.example` | DATABASE_URL, CHIFLOW_API_BASE_URL, CHIFLOW_API_KEY | Selesai |
| Update `src/app/layout.tsx` | Impor Bootstrap CSS + Icons, data-bs-theme="dark", bahasa Indonesia | Selesai |
| Setup `src/components/bootstrap/BootstrapScript.tsx` | SSR-safe Bootstrap JS bundle via useEffect | Selesai |
| Update `package.json` scripts | db:generate, db:migrate, db:seed, db:studio | Selesai |
| Verifikasi `tsc --noEmit` | Lolos tanpa error | Selesai |
| Verifikasi `next build` | Berhasil tanpa error | Selesai |

### Langkah Berikutnya
Milestone 2 — Deterministic Telemetry & Maintenance Engines:
1. Implementasikan `telemetry.service.ts`
2. Implementasikan `maintenance.service.ts`
3. Unit test untuk edge cases

## 2026-12-15 — Milestone 5 Selesai: Container & Hermes Bot Integration

### Milestone 5 — Container & Hermes Bot Integration (Selesai)
| Tugas | Detail | Status |
|-------|--------|--------|
| Dockerfile | Multi-stage build (builder + runner) dengan standalone output, non-root user | Selesai |
| docker-compose.yml | App + PostgreSQL 16, healthcheck, volume persistence, env vars | Selesai |
| next.config.ts | `output: "standalone"` untuk Docker standalone build | Selesai |
| docs/10-hermes-discord-bot.md | Panduan integrasi Hermes Bot Discord (slash commands, contoh kode, Docker) | Selesai |
| Verifikasi `tsc --noEmit` | Lolos tanpa error | Selesai |
| Verifikasi `next build` | Berhasil tanpa error (standalone output) | Selesai |
| Verifikasi `npm test` | 25/25 Vitest tests lolos | Selesai |

### Catatan
Semua dokumen di folder `docs/` merupakan pecahan dari PRD VeloPulse untuk memudahkan eksekusi tahap demi tahap.

## 2026-12-16 — Redesign UI Bootstrap 5 + Identitas Visual

### Ringkasan
Seluruh antarmuka dirombak ulang di atas Bootstrap 5.3 dengan design system sendiri
(`--vp-*` token yang dipetakan ke `--bs-*`), shell responsif baru (sidebar + topbar),
dan logo VeloPulse terpasang di sidebar serta halaman login.

### Design System — `src/app/globals.css`
| Tugas | Detail | Status |
|-------|--------|--------|
| Token warna `--vp-*` | Palet gelap hangat + aksen oranye (`#ff8a3d` / `#c2410c`), sengaja dibedakan dari palet biru Chiflow (`#1f4fd8`) | Selesai |
| Pemetaan Bootstrap | `--bs-primary-rgb`, `--bs-success-rgb`, `--bs-warning-rgb`, `--bs-danger-rgb`, `--bs-info-rgb` di-remap agar utility `.bg-*` & `.btn-*` ikut palet kustom | Selesai |
| Perbaikan urutan impor CSS | `layout.tsx` diubah ke Bootstrap → Bootstrap Icons → `globals.css`; sebelumnya token kustom tertimpa Bootstrap | Selesai |
| Komponen | Kartu statistik, badge soft, tabel, progress, form, alert, empty/loading state, utility tabular-nums | Selesai |
| Kontras aksesibilitas | `--vp-text-dim` dinaikkan ke `#9c8d7e`; seluruh teks lolos WCAG AA (≥ 4.5:1) | Selesai |
| Responsif | Breakpoint 991.98px (sidebar off-canvas) & 575.98px; `prefers-reduced-motion` | Selesai |

### Shell & Navigasi
| Tugas | Detail | Status |
|-------|--------|--------|
| `src/components/layout/ClientShell.tsx` | State `sidebarOpen`, auto-close via `matchMedia(min-width: 992px)`, backdrop, area konten | Selesai |
| `src/components/layout/Sidebar.tsx` | Grup menu "Menu" & "Integrasi", avatar inisial, tombol keluar, logo horizontal | Selesai |
| `src/components/layout/Topbar.tsx` | Sticky topbar, judul per halaman, hamburger mobile, aksi Sync Chiflow | Selesai |
| Hapus komponen lama | `src/components/Navbar.tsx` dan `src/components/bootstrap/BootstrapScript.tsx` dihapus | Selesai |

### Halaman
| Halaman | Perubahan | Status |
|---------|-----------|--------|
| `/` Dashboard | 4 kartu metrik, 2 kartu progress ber-aria, daftar informasi terkini, kartu status kendaraan | Selesai |
| `/maintenance` | 3 kartu statistik, form pemasangan komponen, legenda keausan, tabel dengan tone badge | Selesai |
| `/logs` | 3 kartu statistik, 3 kartu aksi, tabel telemetri | Selesai |
| `/vehicles` | Form tambah/ubah kendaraan + tabel kendaraan | Selesai |
| `/signin` | Kartu login terpusat, logo vertikal, state loading & error | Selesai |

### Identitas Visual (Logo)
| Tugas | Detail | Status |
|-------|--------|--------|
| Aset logo | `public/images/logo-velopulse-horizontal.png` (2688×1512) & `logo-velopulse-vertical.png` (1080×1080) | Selesai |
| Sidebar | `next/image` + `.sidebar-brand-logo` 172×38, `object-fit: cover`, `object-position: center 51.2%` untuk memotong padding kosong PNG | Selesai |
| Halaman login | `next/image` + `.signin-brand-logo` 104×104, `object-fit: contain`, terpusat di atas judul | Selesai |
| Pembersihan CSS | `.sidebar-brand-mark`, `.sidebar-brand-name`, `.sidebar-brand-sub` dihapus | Selesai |

### Verifikasi
| Cek | Hasil |
|-----|-------|
| `npx tsc --noEmit` | Lolos tanpa error |
| `npm run build` | Berhasil, 8/8 halaman ter-render |
| `npm run lint` | 0 error, 8 warning (pre-existing) |
| Audit kontras | Semua elemen teks ≥ 4.5:1 (AA) |
| Scan warna bawaan Bootstrap | Tidak ada `rgb(13,110,253)`, `rgb(25,135,84)`, `rgb(255,193,7)`, `rgb(220,53,69)` tersisa |
| Responsif | 0 overflow horizontal pada 1440px & 390px; sidebar off-canvas aktif di 390px |
| Logo | Sidebar 172×38 tanpa clipping; login 104×104 `contain`; 0 overflow horizontal |

### Langkah Berikutnya
1. Tambah unit test untuk `fuel-estimation.service.ts` dan `vehicle.service.ts`
2. Audit aksesibilitas keyboard pada drawer sidebar
3. Siapkan screenshot/dokumentasi UI untuk `docs/07-ui-specification.md`

## 2026-12-17 — Dokumentasi Kontrak Penerima Data Chiflow

### Ringkasan
Menambahkan dokumentasi spesifikasi endpoint penerima data di sisi Chiflow (proyek sendiri) agar VeloPulse dapat mengirim transaksi BBM & servis ke Chiflow.

### Dokumen Baru
| File | Deskripsi | Status |
|------|-----------|--------|
| `docs/11-chiflow-receiver-spec.md` | Kontrak API penerima data Chiflow: `POST /api/v1/bot/ingest`, `GET /api/v1/wallet/summary`, format payload, idempotency key, respons, autentikasi | Selesai |

### Detail Spesifikasi
| Tugas | Detail | Status |
|-------|--------|--------|
| Endpoint terima transaksi | `POST /api/v1/bot/ingest` dengan payload JSON, field `idempotency_key`, `transaction_type`, `vehicle_id`, `amount_idr`, `occurred_at`, `odometer_km`, `source`, `metadata` | Selesai |
| Format idempotency key | `velopulse:fuel:<id>` untuk fuel log, `velopulse:maintenance:<id>` untuk maintenance log | Selesai |
| Format respons | `synced`, `already_synced`, error 400/500 dengan struktur JSON standar | Selesai |
| Autentikasi | API Key via `Authorization: Bearer` atau `X-API-Key`, disimpan di `.env` (gitignored) | Selesai |
| Alur sinkronisasi VeloPulse | Simpan dengan status `pending` → kirim ke Chiflow → update `synced`/`failed` → retry jika gagal | Selesai |
## 2026-12-19 — Bot Draft API (Human-in-the-Loop) & Konfigurasi Environment

### Ringkasan
Menyiapkan jalur integrasi Hermes (Discord) → VeloPulse berupa endpoint draft
yang **tidak** langsung menulis ke tabel transaksi, plus autentikasi bot terpisah
dari kredensial cron.

### Endpoint Baru
| Endpoint | Fungsi | Status |
|----------|--------|--------|
| `POST /api/v1/bot/draft` | Buat draft `pending_ingests` (idempotent via `idempotency_key`), `expires_at` = +24 jam | Selesai |
| `PATCH /api/v1/bot/draft/[id]` | Ubah `parsed_payload` selama status masih `pending` (409 jika tidak) | Selesai |
| `POST /api/v1/bot/draft/[id]/cancel` | Set status `cancelled` (idempotent) | Selesai |
| `POST /api/v1/bot/draft/[id]/confirm` | Commit ke tabel target dalam transaksi DB + bridge ke Chiflow | Selesai |

### Detail
| Tugas | Detail | Status |
|-------|--------|--------|
| Tabel `pending_ingests` | `idempotency_key` unique, `source` default `discord`, enum `target`/`status`, `parsed_payload` jsonb, `expires_at` default `now() + 24 hours` | Selesai |
| `src/lib/bot-auth.ts` | `requireBotAuth(req)` memvalidasi `Authorization: Bearer <BOT_API_KEY>`; 401 bila kosong/tidak cocok. **Tidak** fallback ke `CHIFLOW_API_KEY`/`CRON_SECRET` | Selesai |
| `.env.example` | Tambah `BOT_API_KEY`, `CRON_SECRET` | Selesai |
| `.gitignore` | Kecualikan `.env` lokal namun tetap commit `.env.example` | Selesai |

## 2026-12-20 — Refactor Manajemen Kendaraan & UI Internal

### Ringkasan
Fitur kendaraan, template komponen, dan pemasangan komponen dipindahkan dari
endpoint API ke **Server Actions** di dalam folder `app/` (fitur internal, bukan
konsumsi eksternal). Endpoint `/api/vehicles/*` dihapus.

### Perubahan
| Tugas | Detail | Status |
|-------|--------|--------|
| Hapus API kendaraan | `src/app/api/vehicles/[id]/route.ts` & `src/app/api/vehicles/first/route.ts` dihapus | Selesai |
| Server Actions kendaraan | `src/app/vehicles/actions.ts` — `listVehicles`, `getVehicleById`, `createVehicle`, `updateVehicle` | Selesai |
| Server Actions template | `src/app/templates/actions.ts` — CRUD `component_templates` per kendaraan | Selesai |
| Server Actions perawatan | `src/app/maintenance/actions.ts` — pemasangan komponen + daftar keausan | Selesai |
| Halaman `/templates` | UI baru: form template + tabel template per kendaraan | Selesai |
| Halaman `/vehicles` | Dipecah menjadi `page.tsx` (server) + `vehicle-form.tsx` (client) | Selesai |
| Hapus `chiflow_account_id` | Kolom dihapus dari schema & service — VeloPulse hanya **mengirim** data ke Chiflow, tidak menarik | Selesai |
| Seed idempotent | `src/db/seed.ts` tidak lagi menduplikasi kendaraan/template saat dijalankan ulang | Selesai |
| Label Bahasa Indonesia | `src/lib/vehicle-label.ts` & `src/lib/category-label.ts`; Sidebar/Topbar memakai istilah Indonesia | Selesai |
| Tombol Sinkron Chiflow | Satu tombol di topbar (`src/app/sync-actions.ts` → `processPendingSync`) | Selesai |

## 2026-12-20 — Odometer Deterministik, Fuel Type & Bridge Chiflow

### Ringkasan
Menutup gap audit G1–G9: resolusi odometer TOTAL dari TRIP, reset TRIP,
kolom `fuel_type`, dan status sinkronisasi Chiflow yang konsisten antara
`confirm` dan retry cron.

### Perubahan
| Tugas | Detail | Status |
|-------|--------|--------|
| `src/lib/odometer.ts` | `resolveOdometer()` — `odometer_km` > 0 dipakai sebagai nilai exact + anchor baru; hanya `trip_km` → estimasi dari anchor; reset TRIP (`is_trip_reset` atau `trip < prev`) → Δ = `trip` | Selesai |
| `calculateDeltaTrip()` | `src/lib/math.ts` — saat `curr < prev` mengembalikan `curr` (bukan `0`); test disesuaikan | Selesai |
| Kolom `fuel_type` | Ditambah di `fuel_logs` (text, nullable) dan diisi dari `payload.fuel_type` saat confirm | Selesai |
| `chiflow_sync_status` | Setelah bridge selesai, baris `fuel_logs`/`maintenance_logs` di-update `synced`/`failed`; `amount_idr <= 0` tidak dikirim | Selesai |
| Retry cron | `POST /api/v1/cron/check` → `processPendingSync()` memakai payload expense yang sama dengan `confirm` (`/api/v1/bot/ingest`), hanya baris `amount_idr > 0` & status `pending`/`failed` | Selesai |
| Telemetri via confirm | Cabang `velopulse_telemetry` memakai `ingestTelemetry()` dengan `estimatedOdometerKm` hasil `resolveOdometer()`, bukan insert nilai 0 | Selesai |
| Verifikasi | `npx drizzle-kit push` + `npx tsc --noEmit` bersih | Selesai |

## 2026-12-20 — Proteksi Autentikasi Halaman Web (NextAuth + Proxy)

### Ringkasan
Halaman web kini wajib login, sementara route mesin-ke-mesin tetap memakai
Bearer API Key / Cron Secret masing-masing.

### Perubahan
| Tugas | Detail | Status |
|-------|--------|--------|
| `middleware.ts` → `src/proxy.ts` | Mengikuti konvensi Next.js 16; dua file bersamaan menyebabkan 500 | Selesai |
| Matcher proxy | Kecualikan `api/auth`, `api/v1/bot`, `api/v1/telemetry`, `api/v1/cron`, `_next/static`, `_next/image`, `favicon.ico`, `images` | Selesai |
| Redirect | Halaman tanpa session → `/signin`; user login yang membuka `/signin` → `/` | Selesai |
| Seed admin | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (default `admin@velopulse.local` / `velopulse123`) | Selesai |
| Verifikasi bridge live | `POST /api/v1/cron/check` dengan `x-cron-secret` → 4 baris `failed` berubah `synced` | Selesai |
| Verifikasi API bot | `/api/v1/bot/draft` tanpa token tetap JSON `401`, bukan redirect HTML | Selesai |

## 2026-12-20 — UI Multi-Kendaraan Konsisten

### Ringkasan
Dasbor, Riwayat, Perawatan, dan Template Komponen kini memakai satu pola
pemilihan kendaraan yang sama (`?vehicle_id=`), sehingga sistem benar-benar
mendukung lebih dari satu kendaraan.

### Perubahan
| Tugas | Detail | Status |
|-------|--------|--------|
| `src/components/vehicle-switcher.tsx` | Komponen kartu pemilih kendaraan; `null` bila hanya ada ≤1 kendaraan | Selesai |
| Dasbor `/` | `searchParams.vehicle_id`, fallback ke kendaraan pertama, menampilkan switcher | Selesai |
| Riwayat `/logs` | Header berisi nama + plat kendaraan, 3 kartu statistik, 3 tabel (telemetri, BBM + badge status Chiflow, servis) | Selesai |
| Perawatan `/maintenance` | Dipecah jadi `page.tsx` (server) + `maintenance-client.tsx`; dropdown diganti switcher, field kendaraan pada form jadi badge read-only | Selesai |
| Template `/templates` | Dropdown diganti switcher; kendaraan terpilih murni dari `?vehicle_id`; `key` pada client agar state ter-reset saat kendaraan berganti | Selesai |
| Kendaraan `/vehicles` | Dropdown kendaraan di kartu pengaturan dihapus (redundan dengan daftar kendaraan di atasnya) | Selesai |
| Verifikasi | `npx tsc --noEmit` bersih, `npm test` 26/26, `npm run build` OK, cek browser untuk kedua kendaraan | Selesai |

### Langkah Berikutnya
1. Hapus `getFirstVehicle()` di `src/app/vehicles/actions.ts` yang sudah tidak terpakai
2. Tambah unit test untuk `odometer.ts` dan `chiflow-bridge.service.ts`
3. Sinkronkan `docs/06-api-specification.md` & `docs/07-ui-specification.md` dengan kondisi terbaru

## 2026-12-21 — Hardening Auth Endpoint Telemetri & Sinkronisasi Dokumentasi

### Ringkasan
Endpoint `/api/v1/telemetry/*` sebelumnya dapat dipanggil tanpa kredensial
(meski sudah dikecualikan dari proxy NextAuth). Kini keduanya memakai
`requireBotAuth()` yang sama dengan `/api/v1/bot/*`, dan seluruh dokumentasi
API diselaraskan dengan kontrak aktual (camelCase, header auth, alur draft HITL).

### Perubahan Kode
| File | Perubahan | Status |
|------|-----------|--------|
| `src/app/api/v1/telemetry/ingest/route.ts` | Tambah `requireBotAuth(request)` di awal `POST`; doc comment menyebut Bearer | Selesai |
| `src/app/api/v1/telemetry/summary/route.ts` | Tambah `requireBotAuth(request)` di awal `GET`; doc comment menyebut Bearer | Selesai |

### Perubahan Dokumentasi
| File | Perubahan | Status |
|------|-----------|--------|
| `docs/06-api-specification.md` | Tabel autentikasi per grup endpoint; kontrak `ingest` (camelCase + `tripCycleId`), `summary` (`?vehicleId=`), seluruh endpoint `/api/v1/bot/draft*`, dan `cron/check` (`x-cron-secret`) | Selesai |
| `docs/10-hermes-discord-bot.md` | Env `VELOPULSE_BOT_API_KEY`; header `Authorization: Bearer` di semua contoh; field body camelCase; `/status` pakai `?vehicleId=`; `/alerts` pakai `x-cron-secret`; `/fuel` diubah ke alur draft HITL; baris troubleshooting 401/403 | Selesai |

### Catatan
- `POST /api/v1/telemetry/ingest` hanya menerima snapshot telemetri; log BBM & servis harus lewat `POST /api/v1/bot/draft` (`target: velopulse_fuel_log` / `velopulse_service_log`).
- `POST /api/v1/cron/check` memproses antrean sinkronisasi Chiflow, bukan mengembalikan daftar alert maintenance.

## 2026-12-23 — Retry Bridge Chiflow + GET Draft + Resolusi Kendaraan by UUID

### Ringkasan
Tiga perbaikan krusial untuk keandalan jembatan VeloPulse → Chiflow dan alur draft HITL yang digunakan oleh Hermes:

1. **Retry otomatis di `sendToChiflow`** — maksimal 3 percobaan ulang dengan backoff eksponensial (1s, 2s, 4s) agar sinkronisasi tidak gagal total saat jaringan atau Chiflow sementara down.
2. **`GET /api/v1/bot/draft/[id]`** (baru) — Hermes bisa cek status draft (`pending`, `confirmed`, `cancelled`, `expired`) dan apakah sudah expired (TTL 24 jam) sebelum menekan tombol confirm.
3. **Resolusi kendaraan by UUID di `confirm`** — prioritas `parsed_payload.vehicle_id` (UUID) → `parsed_payload.vehicle` (nama) → kendaraan pertama. Menghindari ambiguitas jika nama kendaraan duplikat atau berubah.

### Perubahan Kode
| File | Perubahan | Status |
|------|-----------|--------|
| `src/services/chiflow-bridge.service.ts` | `sendToChiflow()` sekarang menerima `maxRetries` (default 3) dan `baseDelayMs` (default 1000); retry otomatis pada 5xx / 429 / error jaringan; `ChiflowSyncResult` tambah field `ledgerEntryId` dan `alreadySynced` | Selesai |
| `src/app/api/v1/bot/draft/[id]/route.ts` | Tambah handler `GET` yang mengembalikan status draft, `parsed_payload`, `expires_at`, dan flag `is_expired` | Selesai |
| `src/app/api/v1/bot/draft/[id]/confirm/route.ts` | Resolusi kendaraan prioritas `vehicle_id` (UUID) → `vehicle` (nama) → first vehicle | Selesai |

### Perubahan Dokumentasi
| File | Perubahan | Status |
|------|-----------|--------|
| `docs/10-hermes-discord-bot.md` | Catatan disarankan panggil `GET /api/v1/bot/draft/[id]` sebelum confirm; prioritas resolusi kendaraan UUID → nama; retry otomatis ditambahkan ke alur sinkronisasi; troubleshooting tambah baris retry & draft expired | Selesai |
| `test-velopulse.http` | Tambah request `GET /api/v1/bot/draft/{{draftId}}` | Selesai |

### Verifikasi
- `npm run build` → `EXIT=0`, semua route terdaftar, TypeScript bersih
- `npm test` → 26/26 lulus

### Langkah Berikutnya
1. Tambah unit test untuk `chiflow-bridge.service.ts` (retry logic)
2. Sinkronkan `docs/06-api-specification.md` dengan endpoint `GET /api/v1/bot/draft/[id]` baru

## 2026-12-23 — Circuit Breaker + Batch Sync Chiflow

### Ringkasan
Dua peningkatan keandalan jembatan VeloPulse → Chiflow:

1. **Circuit Breaker** — setelah 5 kegagalan berturut-turut, request ke Chiflow ditolak segera (tanpa menunggu timeout) selama cooldown 30 detik. Mencegah cascade failure dan antrean menumpuk saat Chiflow down. State otomatis pulih (`half-open` → `closed`) setelah cooldown dan satu request sukses.
2. **Batch Sync** — `processPendingSyncBatch(concurrency = 5)` memproses item pending/failed secara paralel dengan batas concurrency, jauh lebih cepat dari loop sequential. Dipakai oleh `POST /api/v1/cron/check` dan tombol "Sinkron Chiflow" di UI.

### Perubahan Kode
| File | Perubahan | Status |
|------|-----------|--------|
| `src/services/chiflow-bridge.service.ts` | Tambah `CircuitBreakerState` + `circuitBreakerAllow/RecordFailure/RecordSuccess`; integrasi ke `sendToChiflow`; tambah `processPendingSyncBatch()` dan `resetCircuitBreaker()` (untuk testing) | Selesai |
| `src/app/api/v1/cron/check/route.ts` | Pakai `processPendingSyncBatch()` | Selesai |
| `src/app/sync-actions.ts` | Pakai `processPendingSyncBatch()` | Selesai |
| `src/services/chiflow-bridge.test.ts` | Perbaiki `mockFetch` (clone `Response` agar body bisa dibaca ulang saat retry); tambah test circuit breaker (open setelah 5 gagal, reset memulihkan) | Selesai |

### Verifikasi
- `npm test` → 36/36 lulus (10 test chiflow-bridge, termasuk 2 test circuit breaker)
- `npm run build` → `EXIT=0`, TypeScript bersih, semua route terdaftar

### Catatan Teknis
- `mockFetch` sebelumnya mengembalikan objek `Response` yang sama; body `Response` hanya bisa dibaca sekali sehingga retry kedua gagal. Diperbaiki dengan `response.clone()`.
- `processPendingSync()` (sequential) tetap dipertahankan untuk kompatibilitas; `processPendingSyncBatch()` adalah jalur utama sekarang.

## 2026-12-24 — Template Global: Dedupe Data & Cegah Duplikat

### Ringkasan
Migrasi template komponen ke model **global** (`vehicle_id = NULL`, `is_global = true`)
meninggalkan 7 baris template lama yang masih terikat ke kendaraan. Karena
`getTemplates()` mengambil `is_global = true` **atau** `vehicle_id = <kendaraan>`,
setiap komponen tampil dua kali di `/templates` (satu "per kendaraan", satu "Global").

Perbaikan dilakukan tiga lapis: **bersihkan data**, **cegah duplikat di DB**, dan
**dedupe di query** agar UI tetap bersih meski data lama masih ada.

### Perubahan Kode
| File | Perubahan | Status |
|------|-----------|--------|
| `src/db/dedupe-templates.ts` (baru) | Skrip idempotent: kelompokkan template per `(name, category)`, pilih baris kanonik (utamakan `is_global`), pindahkan `component_installations.template_id` ke baris kanonik, lalu hapus duplikat | Selesai |
| `src/db/schema.ts` | `component_templates` diberi dua partial unique index: `component_templates_global_uq` `(name, category) WHERE is_global = true` dan `component_templates_vehicle_uq` `(vehicle_id, name, category) WHERE vehicle_id IS NOT NULL` | Selesai |
| `src/db/seed.ts` | Seed template kini membandingkan `(name, category)` yang sudah ada, bukan sekadar "ada template global?" — hanya menyisipkan yang belum ada | Selesai |
| `src/app/templates/actions.ts` | `getTemplates()` dedupe per `(name, category)`; template khusus kendaraan menimpa template global. `createTemplate`/`updateTemplate` menerjemahkan pelanggaran unique index jadi pesan Indonesia yang jelas | Selesai |
| `package.json` | Script baru `db:dedupe-templates` | Selesai |

### Perubahan Dokumentasi
| File | Perubahan | Status |
|------|-----------|--------|
| `docs/02-data-model.md` | `vehicle_id` nullable + kolom `is_global`, daftar unique index, aturan dedupe tampilan, relasi `vehicles 1:N component_templates` dibatasi ke template non-global | Selesai |

### Hasil Migrasi Data
- 14 baris → 7 baris (7 duplikat per-kendaraan dihapus)
- 7 `component_installations` dipindahkan ke template global yang setara
- `npx drizzle-kit push` → kedua unique index terpasang
- `npm run db:seed` dijalankan ulang → "Component templates already exist, skipping" (idempotent)

### Verifikasi
- `npx tsc --noEmit` → bersih
- `npm test` → 94/94 lulus (4 file)
- Inspeksi DB: seluruh instalasi aktif kini menunjuk template `GLOBAL`

## 2026-12-24 — Hapus Template Global "Busi" (Motor Injeksi)

### Ringkasan
Motor injeksi modern tidak lagi memakai busi konvensional sebagai item
perawatan berkala, sehingga template global `Busi` (kategori `ignition`)
dikeluarkan dari daftar template. Seed dan database disesuaikan agar tidak
lagi membuat/menyimpan template tersebut.

### Perubahan Kode
| File | Perubahan | Status |
|------|-----------|--------|
| `src/db/seed.ts` | Entri template `Busi` dihapus dari daftar seed global | Selesai |
| `src/db/remove-obsolete-templates.ts` (baru) | Skrip idempotent: hapus `component_installations` yang menunjuk template usang, lalu hapus baris `component_templates` global usang (daftar `OBSOLETE_GLOBAL_TEMPLATES`) | Selesai |
| `package.json` | Script baru `db:remove-obsolete-templates` | Selesai |

### Perubahan Dokumentasi
| File | Perubahan | Status |
|------|-----------|--------|
| `docs/01-prd-summary.md` | Daftar suku cadang yang diprediksi tidak lagi menyebut busi | Selesai |
| `docs/04-maintenance-engine.md` | Bagian 4.6 jadi 5 komponen + catatan alasan busi dihapus | Selesai |

### Hasil Migrasi Data
- Template global `Busi` (`17a9673e-…`) dihapus
- 1 `component_installations` yang menunjuk template tersebut dihapus
- Template global tersisa 6: V-belt, Roller, Kampas Rem Depan, Kampas Rem Belakang, Coolant, Oli Mesin
- `npm run db:seed` dijalankan ulang → "Component templates already exist, skipping" (idempotent)

### Verifikasi
- `npx tsc --noEmit` → bersih
- `npm test` → 94/94 lulus (4 file)
