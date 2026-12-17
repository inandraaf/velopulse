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
│   ├── app/                       # Next.js App Router
│   │   ├── layout.tsx             # Root layout (Bootstrap CSS + Icons)
│   │   ├── page.tsx               # Halaman utama
│   │   └── globals.css
│   ├── components/
│   │   └── bootstrap/
│   │       └── BootstrapScript.tsx # SSR-safe Bootstrap JS
│   ├── db/
│   │   ├── schema.ts              # Drizzle schema (7 tabel)
│   │   ├── index.ts               # Drizzle instance + pg Pool
│   │   └── seed.ts                # Seed data awal
│   ├── lib/
│   │   └── math.ts                # Helper presisi angka deterministik
│   └── services/                  # (Milestone 2+) telemetry.service.ts, maintenance.service.ts, chiflow-bridge.service.ts
├── drizzle.config.ts              # Konfigurasi Drizzle Kit
├── .env.example                   # Contoh variabel lingkungan
├── .env                           # Variabel lingkungan (gitignored)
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

Isi `DATABASE_URL` dengan koneksi PostgreSQL Anda:

```
DATABASE_URL="postgresql://user:password@localhost:5432/velopulse"
CHIFLOW_API_BASE_URL="https://api.chiflow.example.com"
CHIFLOW_API_KEY="your-chiflow-api-key"
NEXT_PUBLIC_APP_NAME="VeloPulse"
```

### 4. Setup Database

Generate migrasi Drizzle:

```bash
npm run db:generate
```

Jalankan migrasi ke PostgreSQL:

```bash
npm run db:migrate
```

Seed data awal (kendaraan + component templates):

```bash
npm run db:seed
```

### 5. Jalankan Development Server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

## 📜 NPM Scripts

| Perintah | Deskripsi |
|----------|-----------|
| `npm run dev` | Jalankan development server |
| `npm run build` | Build untuk produksi |
| `npm run start` | Jalankan server produksi |
| `npm run lint` | Jalankan ESLint |
| `npm run db:generate` | Generate migrasi Drizzle |
| `npm run db:migrate` | Jalankan migrasi ke database |
| `npm run db:seed` | Seed data awal |
| `npm run db:studio` | Buka Drizzle Studio |

## 📊 Model Data (7 Tabel)

1. **vehicles** — Profil kendaraan (kapasitas tangki, fuel bars, odometer, dll.)
2. **trip_cycles** — Siklus perjalanan (active/reset)
3. **telemetry_snapshots** — Snapshot spidometer & data telemetri
4. **fuel_logs** — Log pengisian BBM
5. **component_templates** — Template suku cadang & interval penggantian
6. **component_installations** — Riwayat pemasangan komponen
7. **maintenance_logs** — Log servis & bengkel

## 🧮 Perhitungan Deterministik

Semua kalkulasi dilakukan di `src/services/*` dengan tipe desimal yang aman:

- **ΔTRIP** = max(0, TRIP_curr − TRIP_prev)
- **V_used** = TRIP / AVG
- **ΔV** = V_used_curr − V_used_prev
- **AVG_session** = ΔTRIP / ΔV (jika ΔV > 0.01 dan ΔTRIP > 0)
- **V_remaining** = max(0, V_tank − V_used_curr)
- **D_remaining** = V_remaining × AVG_curr
- **Wear %** = (current_odometer − installed_odometer) / interval_km × 100%

## 🔗 Integrasi Chiflow

- **GET** — Ringkasan kas/kantong operasional (dengan graceful fallback)
- **POST /api/v1/bot/ingest** — Sinkronisasi transaksi BBM/servis dengan idempotency key
- **POST /api/v1/cron/check** — Scheduler untuk alert ambang batas tangki/servis

## 🎨 UI

- Bootstrap 5.3 + Bootstrap Icons dengan design system kustom (`--vp-*` token dipetakan ke `--bs-*`)
- Tema gelap hangat dengan aksen oranye (`#ff8a3d` / `#c2410c`), dibedakan dari palet biru Chiflow
- Shell responsif: sidebar tetap di desktop, off-canvas drawer di bawah 992px
- Logo VeloPulse: horizontal di sidebar, vertikal di halaman login (via `next/image`)
- Kontras teks memenuhi WCAG AA (≥ 4.5:1) dan mendukung `prefers-reduced-motion`

## 🔌 Integrasi Chiflow (Penerima Data)

Spesifikasi endpoint yang harus disediakan oleh Chiflow agar VeloPulse dapat mengirim data transaksi BBM & servis:

- **POST /api/v1/bot/ingest** — Terima sinkronisasi transaksi BBM/servis dengan idempotency key
- **GET /api/v1/wallet/summary** — Ringkasan kas/kantong operasional (opsional, fase lanjutan)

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

# Build
npm run build
```

## 📄 Lisensi

MIT

---

Dokumentasi lengkap tersedia di folder `docs/`.
