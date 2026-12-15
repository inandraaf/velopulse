# 07. Spesifikasi UI — Bootstrap 5.3 + Bootstrap Icons

## 7.1 Impor CSS & JS
Di `src/app/layout.tsx`:
- Impor `bootstrap/dist/css/bootstrap.min.css`
- Impor `bootstrap-icons/font/bootstrap-icons.css`
- Aktifkan tema gelap/terang melalui atribut `data-bs-theme` pada `<html>`

## 7.2 JavaScript Bootstrap (SSR-safe)
Muat JavaScript bundle Bootstrap (`bootstrap/dist/js/bootstrap.bundle.min.js`) secara SSR-safe di dalam komponen klien (`"use client"`) menggunakan `useEffect` (atau `react-bootstrap`) agar modal, collapse, dan dropdown tidak memicu error saat server-side rendering.

## 7.3 Komponen Bootstrap yang Digunakan
- `container-fluid`, `row`, `col-*` — tata letak
- `card` — kartu informasi
- `progress` — progress bar kesehatan komponen
- `table-responsive` — tabel histori
- `badge` — status indikator
- `nav-pills` / `nav-tabs` — navigasi halaman
- `form` — form input telemetri & servis
- `alert` — notifikasi peringatan

## 7.4 Tema
- Dukungan tema gelap (dark) dan terang (light) melalui `data-bs-theme`
- Bootstrap Icons untuk ikon navigasi dan status

## 7.5 Responsivitas
Tata letak konsisten di desktop maupun mobile menggunakan grid sistem Bootstrap 5.3.