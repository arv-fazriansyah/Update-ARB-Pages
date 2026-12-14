// Pages Function: /api/version
// Ambil versi ARB dari server versi, cache 10 menit di edge.
// CPU ~1 ms, aman untuk free plan.
import {
  NPSN as DEFAULT_NPSN,
  VERSION_URL as DEFAULT_VERSION_URL,
  YEAR as DEFAULT_YEAR,
} from "../../public/config.js";

const CACHE_TTL = 600;

function cleanVersi(value, fallbackYear = DEFAULT_YEAR) {
  const s = String(value).replace(/[\\/:*?"<>|]+/g, "-").trim();
  return s || fallbackYear;
}

function parseVersion(text, fallbackYear = DEFAULT_YEAR) {
  try {
    const data = JSON.parse(text);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      for (const key of ["versi", "version", "v", "kode", "arb"]) {
        const v = data[key];
        if (v !== undefined && v !== null && v !== "") return cleanVersi(v, fallbackYear);
      }
    } else if (data !== null && typeof data !== "object") {
      return cleanVersi(data, fallbackYear);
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
        if (next && next[j]) return cleanVersi(next[j], fallbackYear);
      }
    }
  }

  for (const row of rows) {
    for (const cell of row) {
      if (/^\d{4}(?:[.\-]\d+)*$/.test(cell)) return cleanVersi(cell, fallbackYear);
    }
  }

  const m = String(text).match(/\d{4}(?:[.\-]\d+)*/);
  return cleanVersi(m ? m[0] : String(text).slice(0, 40), fallbackYear);
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? `public, max-age=${CACHE_TTL}` : "no-store",
      "access-control-allow-origin": "*",
    },
  });

export async function onRequestGet({ env = {} } = {}) {
  const year = env.ARB_YEAR || DEFAULT_YEAR;
  const versionUrl = env.ARB_VERSION_URL || DEFAULT_VERSION_URL;
  const npsn = env.ARB_NPSN || DEFAULT_NPSN;

  try {
    const resp = await fetch(`${versionUrl}?npsn=${encodeURIComponent(npsn)}`, {
      headers: { "user-agent": "arb-web/1.0" },
    });
    if (!resp.ok) {
      return json({ version: year, source: "fallback", reason: `HTTP ${resp.status}` });
    }
    const text = await resp.text();
    return json({ version: parseVersion(text, year), source: "remote" });
  } catch (err) {
    return json({ version: year, source: "fallback", reason: String(err) });
  }
}
