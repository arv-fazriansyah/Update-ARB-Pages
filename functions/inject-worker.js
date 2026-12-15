// Cloudflare Worker: Logika inject ARB 2027
// Dijalankan lokal untuk testing (ES Module)
// Fungsi: terima path file .xlsb, jalankan inject, simpan hasil

import { unzipSync, zipSync } from "../public/vendor/fflate.js";
import { buildFileName, parseVersion, cleanVersi } from "../public/lib/inject.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const OUT_DIR = join(ROOT, ".test-out-inject");

// Memuat source zip (sekali sekali saat start - baca dari disk)
let sourceFilesCache = null;

function getSourceFiles() {
  if (sourceFilesCache) return Promise.resolve(sourceFilesCache);

  // Baca langsung dari disk karena running lokal
  const zipPath = join(ROOT, "public", "source", "arb-source.zip");
  const zipBuf = readFileSync(zipPath);
  sourceFilesCache = unzipSync(new Uint8Array(zipBuf));
  return Promise.resolve(sourceFilesCache);
}

// Ekstrak versi dari nama file
function extractVersiFromFilename(filename) {
  const stem = filename.replace(/\.xlsb$/i, "");
  let s = stem;
  const VERSI_PREFIX_RE = /^\s*v?\d+(?:[.\-]\d+)*(?:\s*-\s*|\s*$)/i;
  for (;;) {
    const next = s.replace(VERSI_PREFIX_RE, "").trim();
    if (!next || next === s) break;
    s = next;
  }
  return s || stem;
}

// Fungsi utama inject
function injectFile(targetBytes, sourceFiles) {
  const target = unzipSync(targetBytes);
  const names = Object.keys(target);

  if (!names.length) {
    throw new Error("File tidak terbaca sebagai paket .xlsb.");
  }
  if (!names.some((n) => n.startsWith("xl/"))) {
    throw new Error("Struktur file tidak dikenali sebagai Excel .xlsb.");
  }

  const out = {};
  let replaced = 0;

  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(sourceFiles, name)) {
      replaced++;
      continue;
    }
    out[name] = target[name];
  }

  const srcNames = Object.keys(sourceFiles);
  for (const name of srcNames) out[name] = sourceFiles[name];

  return {
    bytes: zipSync(out, { level: 6 }),
    replaced,
    added: srcNames.length - replaced,
  };
}

// Cek file exists (ESM compatible)
function fileExists(filepath) {
  try {
    readFileSync(filepath);
    return true;
  } catch {
    return false;
  }
}

// CLI entry point
async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error(
      "Penggunaan: node functions\inject-worker.js \"path/ke/file.xlsb\""
    );
    process.exit(1);
  }

  const sample = args[0];

  if (!existsSync(sample)) {
    console.error(`File tidak ditemukan: ${sample}`);
    process.exit(1);
  }

  // Baca target file
  const targetBytes = readFileSync(sample);

  // Ambil source files
  const sourceFiles = await getSourceFiles();
  console.log(`Target: ${sample}`);
  console.log(`Source: ${Object.keys(sourceFiles).length} entry\n`);

  // Parsing versi dari nama file
  const originalName = sample.replace(/^.*[\\/]/, "").replace(/\.xlsb$/i, "");
  const versi = extractVersiFromFilename(originalName) || "2027";
  const newName = buildFileName(versi, originalName);

  console.log(`Versi terdeteksi: ${versi}`);
  console.log(`Nama file hasil: ${newName}\n`);

  // Proses inject
  try {
    const result = injectFile(targetBytes, sourceFiles);
    console.log(
      `info ${targetBytes.length} B -> ${result.bytes.length} B, ${
        result.replaced
      } diganti, ${result.added} ditambah\n`

    );

    // Tulis hasil
    mkdirSync(OUT_DIR, { recursive: true });
    const outFile = join(OUT_DIR, `${newName}.xlsb`);
    writeFileSync(outFile, Buffer.from(result.bytes));

    console.log(`info hasil ditulis: ${outFile}`);
    console.log(
      `info diganti ${result.replaced} entry, ditambah ${result.added} entry`
    );
  } catch (err) {
    console.error(`Gagal: ${err && err.message ? err.message : err}`);
    process.exit(1);
  }
}

main();