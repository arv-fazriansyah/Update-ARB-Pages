// Sinkronkan environment variable CI ke public/config.js.
// Jika env tidak set, gunakan nilai default dalam kode.
// Jalankan: node scripts/sync-env.js
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "public", "config.js");

// Default values jika environment variable tidak di-set
const DEFAULT_YEAR = "2027";
const DEFAULT_FOLDER = "ARB 2027";
const DEFAULT_VERSION_URL = "https://user.fazriansyah.eu.org/rbk2027";
const DEFAULT_NPSN = "12345";

function get(key) {
  const val = process.env[key];
  if (val) return val;
  // Fallback ke default values
  const defaults = {
    "ARB_YEAR": DEFAULT_YEAR,
    "ARB_FOLDER": DEFAULT_FOLDER,
    "ARB_VERSION_URL": DEFAULT_VERSION_URL,
    "ARB_NPSN": DEFAULT_NPSN,
  };
  return defaults[key];
}

const year = get("ARB_YEAR");
const folder = get("ARB_FOLDER");
const versionUrl = get("ARB_VERSION_URL");
const npsn = get("ARB_NPSN");

const content = `// Dihasilkan otomatis oleh scripts/sync-env.js — nilai default jika env tidak set.
export const YEAR = ${JSON.stringify(year)};
export const FOLDER = ${JSON.stringify(folder)};
export const VERSION_URL = ${JSON.stringify(versionUrl)};
export const NPSN = ${JSON.stringify(npsn)};
`;

writeFileSync(outPath, content, "utf8");
console.log(`Synced ${outPath} (YEAR=${year}, FOLDER=${folder})`);
