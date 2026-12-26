# Guru WanDrone — Portal Pembelajaran Terpadu & E-Rapor SD

Aplikasi web multi-tenant untuk guru SD (Kurikulum Merdeka) yang mengelola **proses pembelajaran sehari-hari** hingga menghasilkan **E-Rapor** dan sinkronisasi **E-Raport Dapodik** sebagai produk akhir.

- **Domain Produksi:** https://guru.wandrone.web.id/
- **Repository:** https://github.com/rwandaz/guru-wandrone
- **Versi Aplikasi:** `0.2.5` (lihat `src/version.ts`)
- **Stack:** React 18 · TypeScript · Vite 6 · Tailwind CSS · Supabase (Postgres + RLS + Edge Functions) · ExcelJS · jsPDF · Chrome Extension Bridge

## Dokumentasi Proyek

| Dokumen | Fungsi |
|---|---|
| [AGENTS.md](./AGENTS.md) | Aturan inti proyek, standar konsistensi, arsitektur & disiplin perubahan (wajib diikuti kontributor & AI agent) |
| [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) | Token warna, tipografi, komponen wajib, kontrak Desktop & HP, serta struktur navigasi |
| [docs/STANDAR_FITUR_DAN_CETAK.md](./docs/STANDAR_FITUR_DAN_CETAK.md) | **Aturan paritas fitur** — standar Preview, Cetak A4/F4, PDF, Export/Import Excel, `downloadFilename.ts`, & Pusat Download |
| [docs/ROADMAP_PORTAL_TERPADU.md](./docs/ROADMAP_PORTAL_TERPADU.md) | Peta jalan bertahap Portal Pembelajaran Terpadu, skema DB additive (`026+`), & checklist fase |
| [docs/PANDUAN_DEPLOY_WEB_SUPABASE.md](./docs/PANDUAN_DEPLOY_WEB_SUPABASE.md) | Panduan migrasi Supabase, GitHub Pages (`guru.wandrone.web.id`), DNS, & ekstensi |

## Perintah Utama

```bash
npm run dev              # Server pengembangan Vite
npm test                 # Jalankan seluruh unit test & invariant test
npm run pack:extension   # Kemas extension/ ke public/extensions/wandrone-erapor-bridge.zip
npm run build            # prebuild (pack extension) + tsc + vite build
npm run backup:server    # Jalankan server backup lokal (port 4820)
```
