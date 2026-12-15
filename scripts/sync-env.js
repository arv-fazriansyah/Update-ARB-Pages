// Sinkronkan .env (atau environment variable CI) ke public/config.js.
// Jalankan: node scripts/sync-env.js
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");
const outPath = join(root, "public", "config.js");

function parseEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const result = {};
  for (const raw of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

const fileEnv = parseEnvFile(envPath);

function get(key) {
  const val = process.env[key] || fileEnv[key];
  if (!val) throw new Error(`Environment variable ${key} tidak di-set`);
  return val;
}

const year = get("ARB_YEAR");
const folder = get("ARB_FOLDER");
const versionUrl = get("ARB_VERSION_URL");
const npsn = get("ARB_NPSN");

const content = `// Dihasilkan otomatis oleh scripts/sync-env.js dari .env — jangan edit manual.
export const YEAR = ${JSON.stringify(year)};
export const FOLDER = ${JSON.stringify(folder)};
export const VERSION_URL = ${JSON.stringify(versionUrl)};
export const NPSN = ${JSON.stringify(npsn)};
`;

writeFileSync(outPath, content, "utf8");
console.log(`Synced ${outPath} (YEAR=${year}, FOLDER=${folder})`);
