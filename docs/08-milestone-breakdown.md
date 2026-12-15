# 08. Panduan Eksekusi — Milestone Breakdown

## Milestone 1 — Foundation & Schema
- Setup Next.js App Router + TypeScript + Zod + Drizzle ORM (pg) + Bootstrap 5.3 & Bootstrap Icons (dengan SSR-safe script initializer)
- Definisikan `src/db/schema.ts`
- Definisikan `src/db/index.ts`
- Helper presisi angka di `src/lib/math.ts`
- Seed data awal kendaraan + komponen

## Milestone 2 — Deterministic Telemetry & Maintenance Engines
- Implementasikan `telemetry.service.ts`
- Implementasikan `maintenance.service.ts`
- Unit test: uji kasus ΔV = 0, reset TRIP, sisa tangki menipis, proyeksi tanggal isi ulang, dan batas keausan komponen

## Milestone 3 — Chiflow Bridge & API Routes
- Implementasikan `chiflow-bridge.service.ts`
- Route `POST /api/v1/telemetry/ingest` dengan idempotency dan validasi Zod
- Route `GET /api/v1/telemetry/summary`
- Route `POST /api/v1/cron/check`

## Milestone 4 — Web UI (Bootstrap 5.3)
- Halaman `/` (Telemetry & Fuel Runway Dashboard)
- Halaman `/maintenance` (Component Health & Service Logs)
- Halaman `/logs` (Snapshots & Fuel History)
- Hubungkan ke service / API

## Milestone 5 — Container & Hermes Bot Integration
- Siapkan Dockerfile (standalone) + docker-compose.yml
- Panduan integrasi tool/command Hermes Bot di Discord

## Kriteria Selesai (Acceptance Criteria)
- Migrasi Drizzle & seed berjalan bersih di PostgreSQL
- Unit test untuk perhitungan efisiensi sesi, estimasi sisa bensin, proyeksi jadwal isi ulang, dan keausan komponen lolos seluruh edge case
- Mengirim payload snapshot atau log BBM secara berulang dengan idempotency_key yang sama tidak menggandakan data maupun transaksi di Chiflow
- `next typegen` / `tsc --noEmit` dan `next build` sukses tanpa error