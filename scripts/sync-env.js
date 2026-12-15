// Sinkronkan konfigurasi terpusat (config.json) ke public/config.js.
// Environment variable tetap bisa override (untuk CI).
// Jalankan: node scripts/sync-env.js
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = join(root, "config.json");
const outPath = join(root, "public", "config.js");

let config = {};
if (existsSync(configPath)) {
  config = JSON.parse(readFileSync(configPath, "utf8"));
}

const year = parseInt(process.env.ARB_YEAR ?? config.year ?? 2027, 10);

const folder = `ARB ${year}`;
const versionUrl = process.env.ARB_VERSION_URL ?? (config.versionUrlBase ?? "https://user.fazriansyah.eu.org/rbk") + year;
const npsn = process.env.ARB_NPSN ?? config.npsn ?? "12345";

const content = `// Dihasilkan otomatis oleh scripts/sync-env.js dari config.json (year=${year})
export const YEAR = ${JSON.stringify(String(year))};
export const FOLDER = ${JSON.stringify(folder)};
export const VERSION_URL = ${JSON.stringify(versionUrl)};
export const NPSN = ${JSON.stringify(npsn)};
`;

writeFileSync(outPath, content, "utf8");
console.log(`Synced ${outPath} (YEAR=${year}, FOLDER=${folder}, VERSION_URL=${versionUrl}, NPSN=${npsn})`);