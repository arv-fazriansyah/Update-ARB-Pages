# UPDATE ARB 2027 — versi web

Update VBA dan ribbon ARB 2027 pada berkas `.xlsb`, **100% di peramban**.
Berkas tidak pernah diunggah; Cloudflare Pages hanya menyajikan HTML/JS dan source VBA (±2,9 MB).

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
public/
  index.html                    UI (satu kartu, dua state: input & hasil)
  app.js                        alur UI: versi, source, progress, hasil, unduh
  lib/inject.js                 logika inti (parseVersion, buildFileName, inject)
  worker/inject-worker.js       jalankan inject() di luar main thread
  vendor/fflate.js              fflate ESM (unzip/zip)
  source/arb-source.zip         35 entry source ARB 2027
  source/source.json            manifest (jumlah berkas, tanggal build, sha256)
functions/api/version.js        Pages Function: versi dari server (hindari CORS)
scripts/build-source.py         bangun ulang source zip dari repo GitHub
scripts/test-inject.js          test logika inject + versi (Node)
scripts/verify-output.py        verifikasi silang hasil inject (Python zipfile)
scripts/zip-stats.py            bandingkan metode & rasio kompresi
scripts/serve.js                static server lokal
scripts/shot*.py                screenshot UI via browser-use (dev)
```

## Jalankan lokal

```powershell
cd C:\Users\Fazriansyah\Project-AI\arb-web
node scripts/serve.js 8080     # http://127.0.0.1:8080
```

`/api/version` tidak tersedia di server statis; app otomatis fallback ke
`https://user.fazriansyah.eu.org/rbk2027`. Untuk menguji Pages Function sekaligus:

```powershell
npx wrangler pages dev public
```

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

## Deploy (Cloudflare Pages)

```powershell
npx wrangler pages project create arb-web --production-branch main
npx wrangler pages deploy public --project-name arb-web
```

Folder `functions/` terdeteksi otomatis (Pages Functions). Tidak perlu KV, R2, atau Worker terpisah:
CPU berat ada di perangkat pengguna, jadi tetap aman di paket gratis.

## Catatan

- Ukuran hasil lebih kecil dari aslinya karena fflate memakai deflate level 6,
  sedangkan Excel memakai deflate cepat. Isi berkas tidak berubah.
- Batas praktis: RAM peramban (berkas 26 MB → ±177 MB saat dibongkar, puncak ±350 MB).
- Semua teks di UI berbahasa Indonesia; nama berkas hasil mengikuti aturan desktop.
