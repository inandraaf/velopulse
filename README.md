# VeloPulse — Motorcycle Telemetry, Fuel Runway & Predictive Maintenance

<p align="center">
  <img src="public/images/logo-velopulse-vertical.png" alt="VeloPulse" width="180" />
</p>

Aplikasi web full-stack untuk memantau telemetri perjalanan motor, estimasi sisa bensin & proyeksi jadwal isi ulang, keausan komponen (predictive maintenance), serta integrasi dua arah dengan **Chiflow** melalui bot Discord (**Hermes Bot**).

## 🚀 Stack Teknologi

| Komponen | Teknologi |
|----------|-----------|
| Framework | Next.js 16.5.1 (App Router, TypeScript) |
| Database | PostgreSQL |
| ORM | Drizzle ORM + Drizzle Kit |
| Validasi | Zod |
| Autentikasi | NextAuth v5 (Credentials + bcrypt), guard via `src/proxy.ts` |
| Testing | Vitest |
| UI | Bootstrap 5.3 + Bootstrap Icons |
| Deployment | Docker (standalone output) + docker-compose |
| Integrasi | Chiflow API, Discord Bot (Hermes) |

## 📁 Struktur Proyek

```
velopulse/
├── docs/                          # Dokumentasi PRD & progres
│   ├── 01-prd-summary.md
│   ├── 02-data-model.md
│   ├── 03-telemetry-engine.md
│   ├── 04-maintenance-engine.md
│   ├── 05-chiflow-integration.md
│   ├── 06-api-specification.md
│   ├── 07-ui-specification.md
│   ├── 08-milestone-breakdown.md
│   ├── 09-acceptance-criteria.md
│   ├── 10-hermes-discord-bot.md
│   ├── 11-chiflow-receiver-spec.md
│   └── PROGRESS_LOG.md
├── src/
│   ├── auth.ts                    # Konfigurasi NextAuth (Credentials + bcrypt)
│   ├── proxy.ts                   # Guard halaman web (Next.js 16 proxy)
│   ├── app/                       # Next.js App Router
│   │   ├── layout.tsx             # Root layout (Bootstrap CSS + Icons)
│   │   ├── page.tsx               # Dasbor (multi-kendaraan via ?vehicle_id)
│   │   ├── globals.css
│   │   ├── sync-actions.ts        # Server Action "Sinkron Chiflow"
│   │   ├── signin/                # Halaman login
│   │   ├── vehicles/              # Daftar + form kendaraan (Server Actions)
│   │   ├── templates/             # Template komponen (Server Actions)
│   │   ├── maintenance/           # Pemasangan komponen & status keausan
│   │   ├── logs/                  # Riwayat telemetri, BBM, servis
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       └── v1/
│   │           ├── bot/draft/…    # Human-in-the-Loop draft (create/patch/cancel/confirm)
│   │           ├── telemetry/…    # ingest & summary
│   │           └── cron/check/    # Retry sinkronisasi Chiflow
│   ├── components/
│   │   ├── layout/                # ClientShell, Sidebar, Topbar
│   │   └── vehicle-switcher.tsx   # Pemilih kendaraan (kartu)
│   ├── db/
│   │   ├── schema.ts              # Drizzle schema (12 tabel)
│   │   ├── index.ts               # Drizzle instance + pg Pool
│   │   ├── seed.ts                # Seed data awal (idempotent)
│   │   └── seed-telemetry.ts      # Seed snapshot telemetri contoh
│   ├── lib/
│   │   ├── math.ts                # Helper presisi angka deterministik
│   │   ├── odometer.ts            # resolveOdometer() — TRIP → TOTAL
│   │   ├── bot-auth.ts            # requireBotAuth() (Bearer BOT_API_KEY)
│   │   ├── category-label.ts      # Label kategori komponen (ID)
│   │   └── vehicle-label.ts       # Label kendaraan (ID)
│   └── services/                  # telemetry, fuel-estimation, maintenance, vehicle, chiflow-bridge
├── drizzle.config.ts              # Konfigurasi Drizzle Kit
├── .env.example                   # Contoh variabel lingkungan
├── .env                           # Variabel lingkungan (gitignored)
├── test-velopulse.http            # Contoh request manual (REST Client)
├── package.json
├── tsconfig.json
└── next.config.ts
```

## 🛠️ Instalasi & Setup

### 1. Clone Repository

```bash
git clone https://github.com/inandraaf/velopulse.git
cd velopulse
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Konfigurasi Environment

Salin `.env.example` ke `.env` dan sesuaikan nilai:

```bash
cp .env.example .env
```

Isi variabel berikut di `.env`:

```
DATABASE_URL="postgresql://user:password@localhost:5432/velopulse"
CHIFLOW_API_BASE_URL="https://api.chiflow.example.com"
CHIFLOW_API_KEY="your-chiflow-api-key"
CRON_SECRET="your-cron-secret"
BOT_API_KEY="your-bot-api-key"
NEXT_PUBLIC_APP_NAME="VeloPulse"
AUTH_SECRET="your-auth-secret-change-in-production"
SEED_ADMIN_EMAIL="admin@velopulse.local"
SEED_ADMIN_PASSWORD="velopulse123"
```

| Variabel | Kegunaan |
|----------|----------|
| `DATABASE_URL` | Koneksi PostgreSQL |
| `CHIFLOW_API_BASE_URL` / `CHIFLOW_API_KEY` | Bridge keluar ke Chiflow (`POST /api/v1/bot/ingest`) |
| `CRON_SECRET` | Header `x-cron-secret` untuk `POST /api/v1/cron/check` |
| `BOT_API_KEY` | Bearer token untuk `/api/v1/bot/*` **dan** `/api/v1/telemetry/*` (tidak fallback ke kredensial lain) |
| `AUTH_SECRET` | Secret NextAuth (wajib di produksi) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Akun admin yang dibuat `npm run db:seed` |

### 4. Setup Database

Generate migrasi Drizzle:

```bash
npm run db:generate
```

Jalankan migrasi ke PostgreSQL:

```bash
npm run db:migrate
```

Seed data awal (admin user + kendaraan + component templates, idempotent):

```bash
npm run db:seed
```

### 5. Jalankan Development Server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser. Jika port 3000 sudah
dipakai proses lain (mis. Chiflow), Next.js otomatis memakai port berikutnya
(mis. `http://localhost:3001`) — gunakan port yang tertulis di output `npm run dev`.

Login memakai akun hasil seed (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

## 📜 NPM Scripts

| Perintah | Deskripsi |
|----------|-----------|
| `npm run dev` | Jalankan development server |
| `npm run build` | Build untuk produksi |
| `npm run start` | Jalankan server produksi |
| `npm run lint` | Jalankan ESLint |
| `npm test` | Jalankan unit test (Vitest) |
| `npm run test:watch` | Unit test mode watch |
| `npm run db:generate` | Generate migrasi Drizzle |
| `npm run db:migrate` | Jalankan migrasi ke database |
| `npm run db:seed` | Seed data awal |
| `npm run db:studio` | Buka Drizzle Studio |

## 📊 Model Data (12 Tabel)

**Domain VeloPulse**

1. **vehicles** — Profil kendaraan (kapasitas tangki, fuel bars, odometer, dll.)
2. **trip_cycles** — Siklus perjalanan (active/reset)
3. **telemetry_snapshots** — Snapshot spidometer & data telemetri
4. **fuel_logs** — Log pengisian BBM (`fuel_type`, `chiflow_sync_status`)
5. **component_templates** — Template suku cadang & interval penggantian
6. **component_installations** — Riwayat pemasangan komponen
7. **maintenance_logs** — Log servis & bengkel (`chiflow_sync_status`)
8. **pending_ingests** — Draft Human-in-the-Loop dari bot Discord

**Autentikasi (NextAuth)**

9. **users** — Akun login web (password bcrypt, `role`)
10. **accounts** — Akun OAuth (disediakan adapter NextAuth)
11. **sessions** — Session login
12. **verificationTokens** — Token verifikasi email

## 🧮 Perhitungan Deterministik

Semua kalkulasi dilakukan di `src/lib/math.ts`, `src/lib/odometer.ts`, dan `src/services/*`:

- **ΔTRIP** = TRIP_curr − TRIP_prev; jika TRIP_curr < TRIP_prev (TRIP di-reset) → ΔTRIP = TRIP_curr
- **Odometer TOTAL** = `resolveOdometer()`: `odometer_km` > 0 dipakai sebagai nilai exact + anchor baru; jika hanya `trip_km`, TOTAL = anchor terakhir + ΔTRIP
- **V_used** = TRIP / AVG
- **ΔV** = V_used_curr − V_used_prev
- **AVG_session** = ΔTRIP / ΔV (jika ΔV > 0.01 dan ΔTRIP > 0)
- **V_remaining** = max(0, V_tank − V_used_curr)
- **D_remaining** = V_remaining × AVG_curr
- **Wear %** = (current_odometer − installed_odometer) / interval_km × 100%

## 🔗 Integrasi Chiflow (Pengiriman Data)

VeloPulse hanya **mengirim** data ke Chiflow (tidak menarik data akun Chiflow):

- **POST `${CHIFLOW_API_BASE_URL}/api/v1/bot/ingest`** — Kirim expense BBM/servis dengan `idempotency_key` (`velopulse:<target>:<draft_id>`), `source: "velopulse"`, `type: "expense"`, `amount_idr`, `category` (`fuel`/`maintenance`), `occurred_at`, `notes`
- Hanya dikirim bila `amount_idr > 0` dan kredensial Chiflow tersedia
- Kegagalan Chiflow **tidak** me-rollback data VeloPulse; baris ditandai `chiflow_sync_status = 'failed'`
- **POST /api/v1/cron/check** — Retry/fail-safe: memproses baris `amount_idr > 0` dengan status `pending`/`failed`, lalu menandai `synced`
- Tombol **Sinkron Chiflow** di topbar memanggil Server Action yang sama (`processPendingSync`)

## 🔐 Autentikasi

- Halaman web (`/`, `/vehicles`, `/templates`, `/maintenance`, `/logs`) wajib login → redirect ke `/signin`
- `src/proxy.ts` (Next.js 16 proxy) mengecualikan route mesin-ke-mesin: `/api/auth/*`, `/api/v1/bot/*`, `/api/v1/telemetry/*`, `/api/v1/cron/*`, serta aset statis
- `/api/v1/bot/*` **dan** `/api/v1/telemetry/*` memakai `Authorization: Bearer <BOT_API_KEY>` (`src/lib/bot-auth.ts`)
- `/api/v1/cron/check` memakai header `x-cron-secret`

## 🧩 Endpoint API

| Method | Path | Auth | Fungsi |
|--------|------|------|--------|
| POST | `/api/v1/bot/draft` | Bearer `BOT_API_KEY` | Buat draft `pending_ingests` (idempotent, expired +24 jam) |
| PATCH | `/api/v1/bot/draft/[id]` | Bearer `BOT_API_KEY` | Ubah `parsed_payload` selama `pending` |
| POST | `/api/v1/bot/draft/[id]/cancel` | Bearer `BOT_API_KEY` | Batalkan draft |
| POST | `/api/v1/bot/draft/[id]/confirm` | Bearer `BOT_API_KEY` | Commit ke tabel target + bridge Chiflow |
| POST | `/api/v1/telemetry/ingest` | Bearer `BOT_API_KEY` | Ingest snapshot telemetri deterministik |
| GET | `/api/v1/telemetry/summary` | Bearer `BOT_API_KEY` | Ringkasan telemetri kendaraan (`?vehicleId=`) |
| POST | `/api/v1/cron/check` | `x-cron-secret` | Retry sinkronisasi Chiflow |

Contoh request manual tersedia di `test-velopulse.http`.

## 🎨 UI

- Bootstrap 5.3 + Bootstrap Icons dengan design system kustom (`--vp-*` token dipetakan ke `--bs-*`)
- Tema gelap hangat dengan aksen oranye (`#ff8a3d` / `#c2410c`), dibedakan dari palet biru Chiflow
- Shell responsif: sidebar tetap di desktop, off-canvas drawer di bawah 992px
- **Multi-kendaraan**: Dasbor, Riwayat, Perawatan, dan Template Komponen memakai komponen `VehicleSwitcher` (kartu) dengan state di query `?vehicle_id`
- Istilah antarmuka memakai Bahasa Indonesia
- Logo VeloPulse: horizontal di sidebar, vertikal di halaman login (via `next/image`)
- Kontras teks memenuhi WCAG AA (≥ 4.5:1) dan mendukung `prefers-reduced-motion`

## 🔌 Integrasi Chiflow (Penerima Data)

Spesifikasi endpoint yang harus disediakan oleh Chiflow agar VeloPulse dapat mengirim data transaksi BBM & servis:

- **POST /api/v1/bot/ingest** — Terima sinkronisasi transaksi BBM/servis dengan idempotency key
- **GET /api/v1/runway/summary** — Ringkasan runway / Safe-to-Spend (opsional, fase lanjutan)
- **GET /api/v1/bot/accounts** — Daftar akun Chiflow untuk pemetaan `account_id` (opsional)
- **GET /api/v1/bot/transactions** — Daftar transaksi per rentang waktu (opsional)

Detail lengkap ada di `docs/11-chiflow-receiver-spec.md`.

## 📋 Milestone

| Milestone | Deskripsi | Status |
|-----------|-----------|--------|
| 1 | Foundation & Schema | ✅ Selesai |
| 2 | Deterministic Telemetry & Maintenance Engines | ✅ Selesai |
| 3 | Chiflow Bridge & API Routes | ✅ Selesai |
| 4 | Web UI (Bootstrap 5.3) | ✅ Selesai |
| 5 | Container & Hermes Bot Integration | ✅ Selesai |

## 🧪 Testing

```bash
# Type check
npx tsc --noEmit

# Unit test (Vitest)
npm test

# Build
npm run build
```

## 📄 Lisensi

MIT

---

Dokumentasi lengkap tersedia di folder `docs/`.
