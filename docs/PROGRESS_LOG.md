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