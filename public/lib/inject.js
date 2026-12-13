// Logic inti UPDATE ARB 2027 — dipakai app browser dan test Node.
//
// File .xlsb adalah paket ZIP (OPC), bukan format biner khusus.
// "Inject VBA" = salin semua entry zip lama, ganti entry yang namanya
// sama dengan file source (customUI/*, xl/vbaProject.bin, gambar), lalu
// tulis entry source yang belum ada. Sama persis dengan inject() di
// update_arb_gui.pyw.
import { unzipSync, zipSync } from "../vendor/fflate.js";

export const YEAR = "2027";
export const VERSION_URL = "https://user.fazriansyah.eu.org/rbk2027";
export const NPSN = "12345";

// Sama dengan VERSI_PREFIX_RE di update_arb_gui.pyw
const VERSI_PREFIX_RE = /^\s*v?\d+(?:[.\-]\d+)*(?:\s*-\s*|\s*$)/i;

/* ---------- teks ---------- */

export function cleanVersi(value) {
  const s = String(value).replace(/[\\/:*?"<>|]+/g, "-").trim();
  return s || YEAR;
}

export function stripVersiPrefix(stem) {
  let s = stem;
  for (;;) {
    const next = s.replace(VERSI_PREFIX_RE, "").trim();
    if (!next || next === s) break;
    s = next;
  }
  return s || stem;
}

export function buildFileName(versi, originalName) {
  const base = stripVersiPrefix(originalName.replace(/\.xlsb$/i, ""));
  return `${cleanVersi(versi)} - ${base}.xlsb`;
}

/* ---------- versi ---------- */

export function parseVersion(text) {
  try {
    const data = JSON.parse(text);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      for (const key of ["versi", "version", "v", "kode", "arb"]) {
        const v = data[key];
        if (v !== undefined && v !== null && v !== "") return cleanVersi(v);
      }
    } else if (data !== null && typeof data !== "object") {
      return cleanVersi(data);
    }
  } catch {
    /* bukan JSON */
  }

  const rows = String(text)
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => line.split(/[\t,;]/).map((c) => c.trim()));

  const keys = new Set(["versi", "version", "v", "arb", "kode"]);
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      if (keys.has(rows[i][j].toLowerCase())) {
        const next = rows[i + 1];
        if (next && next[j]) return cleanVersi(next[j]);
      }
    }
  }

  for (const row of rows) {
    for (const cell of row) {
      if (/^\d{4}(?:[.\-]\d+)*$/.test(cell)) return cleanVersi(cell);
    }
  }

  const m = String(text).match(/\d{4}(?:[.\-]\d+)*/);
  return cleanVersi(m ? m[0] : String(text).slice(0, 40));
}

/* ---------- inject ---------- */

/**
 * Update paket .xlsb dengan file source.
 * @param {Uint8Array} targetBytes isi file .xlsb asli
 * @param {Record<string, Uint8Array>} sourceFiles entry source (path -> isi)
 * @returns {{bytes: Uint8Array, replaced: number, added: number}}
 */
export function inject(targetBytes, sourceFiles) {
  const target = unzipSync(targetBytes);
  const names = Object.keys(target);

  if (!names.length) {
    throw new Error("File tidak terbaca sebagai paket .xlsb.");
  }
  if (!names.some((n) => n.startsWith("xl/"))) {
    throw new Error("Struktur file tidak dikenali sebagai Excel .xlsb.");
  }

  /** @type {Record<string, Uint8Array>} */
  const out = {};
  let replaced = 0;

  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(sourceFiles, name)) {
      replaced++; // diganti entry dari source
      continue;
    }
    out[name] = target[name];
  }

  const srcNames = Object.keys(sourceFiles);
  for (const name of srcNames) out[name] = sourceFiles[name];

  return { bytes: zipSync(out, { level: 6 }), replaced, added: srcNames.length - replaced };
}

export const MIME_XLSB = "application/vnd.ms-excel.sheet.binary.macroEnabled.12";
