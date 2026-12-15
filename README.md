# UPDATE ARB 2027 — versi web

Update VBA dan ribbon ARB 2027 pada berkas `.xlsb`, **100% di peramban**.
Berkas tidak pernah diunggah; Cloudflare Worker menyajikan HTML/JS + source VBA (±2,9 MB) sebagai Static Assets, plus API proxy versi & latest-source.

## Cara kerja

`.xlsb` adalah paket ZIP (OPC). Proses "Update" berarti:

1. buka `.xlsb` sebagai ZIP,
2. salin semua entry, kecuali yang namanya sama dengan entry source,
3. tulis semua entry source (`customUI/*`, `xl/vbaProject.bin`, gambar),
4. zip ulang, beri nama `{versi} - {nama asli}.xlsb`.

Logika ini identik dengan `inject()` di `update_arb_gui.pyw` (yang memakai `zipfile`).
Pemrosesan dijalankan di Web Worker (`public/worker/inject-worker.js`) supaya UI tidak freeze,
dengan fallback ke main thread bila Worker tidak tersedia.

## Struktur

```
public/                     Static Assets (di-serve oleh Worker via ASSETS binding)
  index.html                    UI (satu kartu, dua state: input & hasil)
  app.js                        alur UI: versi, source, progress, hasil, unduh
  lib/inject.js                 logika inti (parseVersion, buildFileName, inject)
  worker/inject-worker.js       Web Worker: jalankan inject() di luar main thread
  vendor/fflate.js              fflate ESM (unzip/zip)
  config.js                     di-generate oleh scripts/sync-env.js (tanpa .env)
  source/arb-source.zip         35 entry source ARB 2027
  source/source.json            manifest (jumlah berkas, tanggal build, sha256)
src/
  worker.js                   Cloudflare Worker: API routes + delegasi static ke ASSETS
wrangler.toml                 config Worker (main, compatibility_date, [assets] binding)
scripts/build-source.py         bangun ulang source zip dari repo GitHub
scripts/sync-env.js            generate public/config.js dari env (atau default)
scripts/test-inject.js          test logika inject + versi (Node)
scripts/verify-output.py        verifikasi silang hasil inject (Python zipfile)
scripts/zip-stats.py            bandingkan metode & rasio kompresi
scripts/serve.js                static server lokal (tanpa API)
```

## Jalankan lokal

```powershell
# Static saja (tanpa API versi / latest-source; app fallback ke server remote)
node scripts/serve.js 8080     # http://127.0.0.1:8080

# Worker penuh (API + static assets) — direkomendasikan
npx wrangler dev               # http://127.0.0.1:8787
```

Saat `wrangler dev`, `/api/version` dan `/api/latest-source` tersedia.
Saat `scripts/serve.js` (static murni), endpoint itu 404 dan app otomatis
fallback ke `https://user.fazriansyah.eu.org/rbk2027`.

## Test

```powershell
# logika inject + nama berkas + versi (butuh satu berkas .xlsb contoh)
node scripts/test-inject.js "C:\path\ke\contoh.xlsb"

# verifikasi silang hasil dengan Python zipfile
python scripts/verify-output.py ".test-out\HASIL.xlsb" "contoh.xlsb" "public\source\arb-source.zip"
```

Hasil test terakhir (contoh 26,09 MB): 35 entry source identik, 267 entry asli identik,
`testzip()` bersih, ukuran keluar 8,11 MB (kompresi lebih rapat, isi mentah tetap 177 MB).

## Build ulang source

```powershell
python scripts/build-source.py
```

Mengunduh `arv-fazriansyah/updateARB` (branch `main`, fallback `master`),
mengambil folder `ARB 2027`, lalu menulis `public/source/arb-source.zip` + `source.json`.

## Deploy (Cloudflare Worker)

```powershell
npx wrangler deploy
```

- `public/` di-bundel sebagai **Static Assets** (di-serve otomatis via ASSETS binding).
- `src/worker.js` menangani API (`/api/version`, `/api/latest-source`) lalu
  delegasikan request lain ke asset server.
- Tidak perlu KV, R2, atau Worker terpisah: CPU berat ada di perangkat pengguna,
  jadi tetap aman di paket gratis.

## Catatan

- Ukuran hasil lebih kecil dari aslinya karena fflate memakai deflate level 6,
  sedangkan Excel memakai deflate cepat. Isi berkas tidak berubah.
- Batas praktis: RAM peramban (berkas 26 MB → ±177 MB saat dibongkar, puncak ±350 MB).
- Semua teks di UI berbahasa Indonesia; nama berkas hasil mengikuti aturan desktop.
