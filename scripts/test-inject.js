// Test logika inject tanpa browser: pakai file .xlsb asli + source zip statis.
// Jalankan: node scripts/test-inject.js "path/ke/file.xlsb"
//
// Yang diverifikasi:
//  1. inject() menghasilkan zip yang valid dan bisa dibaca ulang
//  2. semua entry source masuk, dan ukurannya identik dengan source
//  3. semua entry asli yang tidak bentrok tetap ada
//  4. nama file hasil sesuai aturan desktop (versi - nama asli)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "../public/vendor/fflate.js";
import { buildFileName, inject, parseVersion } from "../public/lib/inject.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const outDir = join(root, ".test-out");

let failures = 0;
const ok = (msg) => console.log(`  OK   ${msg}`);
const bad = (msg) => {
  failures++;
  console.log(`  FAIL ${msg}`);
};
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));

function main() {
  const sample = process.argv[2];
  if (!sample || !existsSync(sample)) {
    console.error("Pemakaian: node scripts/test-inject.js \"path/ke/file.xlsb\"");
    process.exit(2);
  }

  console.log(`Target : ${sample}`);
  const targetBytes = new Uint8Array(readFileSync(sample));

  const sourceZip = new Uint8Array(readFileSync(join(root, "public/source/arb-source.zip")));
  const sourceFiles = unzipSync(sourceZip);
  console.log(`Source : ${Object.keys(sourceFiles).length} entry, ${sourceZip.length} byte\n`);

  // --- 1. parseVersion ---
  console.log("parseVersion()");
  // clean_versi di desktop tidak membuang prefiks "v" -> perilaku harus sama
  check(
    parseVersion('{"versi":"v12.12.2026"}') === "v12.12.2026",
    'JSON {"versi":"v12.12.2026"} -> v12.12.2026 (sama dengan desktop)'
  );
  check(parseVersion("2027.1.1") === "2027.1.1", "teks polos versi");
  check(parseVersion("versi,2027.12.1") === "2027.12.1", "CSV header 'versi'");
  check(parseVersion("a/b:c") === "a-b-c", "karakter ilegal nama file dibersihkan");

  // --- 2. nama file ---
  console.log("\nbuildFileName()");
  check(
    buildFileName("12.12.2026", "v26.11.2026 - ARB - BOS 2027.xlsb") ===
      "12.12.2026 - ARB - BOS 2027.xlsb",
    "prefiks versi lama dibuang"
  );
  check(
    buildFileName("v9.1.2027", "ARB - BOS 2027.xlsb") === "v9.1.2027 - ARB - BOS 2027.xlsb",
    "nama tanpa prefiks versi"
  );

  // --- 3. inject ---
  console.log("\ninject()");
  const t0 = Date.now();
  const { bytes, replaced, added } = inject(targetBytes, sourceFiles);
  const ms = Date.now() - t0;
  console.log(`  info ${targetBytes.length} B -> ${bytes.length} B, ${ms} ms, diganti ${replaced}, ditambah ${added}`);

  // zip hasil harus bisa dibaca ulang
  let outEntries = null;
  try {
    outEntries = unzipSync(bytes);
  } catch (err) {
    bad(`hasil bukan zip valid: ${err.message}`);
  }

  if (outEntries) {
    ok("hasil terbaca sebagai zip");

    const outNames = Object.keys(outEntries);
    const srcNames = Object.keys(sourceFiles);

    const missingSrc = srcNames.filter((n) => !outEntries[n]);
    check(missingSrc.length === 0, `semua ${srcNames.length} entry source ada`);

    const sizeMismatch = srcNames.filter(
      (n) => outEntries[n] && outEntries[n].length !== sourceFiles[n].length
    );
    check(sizeMismatch.length === 0, "ukuran entry source tidak berubah");

    const origEntries = unzipSync(targetBytes);
    const origNames = Object.keys(origEntries);
    const missingOrig = origNames.filter(
      (n) => !srcNames.includes(n) && !outEntries[n]
    );
    check(missingOrig.length === 0, `entry asli non-bentrok tetap utuh (${origNames.length} asli)`);

    const changedOrig = origNames.filter(
      (n) =>
        !srcNames.includes(n) &&
        outEntries[n] &&
        Buffer.compare(Buffer.from(outEntries[n]), Buffer.from(origEntries[n])) !== 0
    );
    check(changedOrig.length === 0, "isi entry asli tidak diubah");

    check(
      srcNames.some((n) => n.includes("vbaProject")) || srcNames.some((n) => n.startsWith("customUI")),
      "entry VBA/customUI ada di hasil"
    );

    // tulis hasil supaya bisa dibuka manual di Excel
    mkdirSync(outDir, { recursive: true });
    const outFile = join(outDir, buildFileName("TEST", sample.split(/[\\/]/).pop()));
    writeFileSync(outFile, bytes);
    console.log(`  info hasil ditulis: ${outFile}`);
  }

  console.log(
    failures === 0 ? "\nSEMUA TEST LULUS" : `\n${failures} TEST GAGAL`
  );
  process.exit(failures === 0 ? 0 : 1);
}

main();
