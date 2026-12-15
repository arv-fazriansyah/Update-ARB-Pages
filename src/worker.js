// Cloudflare Worker: serve static assets (public/) + API routes.
//
// Struktur:
//   - `/api/version`     -> ambil versi ARB dari server versi (proxy, hindari CORS)
//   - `/api/latest-source` -> proxy GitHub archive ZIP dengan CORS headers
//   - semua route lain   -> delegasikan ke ASSETS (static files di public/)
//
// Tidak pakai .env. Nilai default (YEAR, FOLDER, VERSION_URL, NPSN) di-read
// dari public/config.js (di-generate oleh scripts/sync-env.js).

import {
  NPSN as DEFAULT_NPSN,
  VERSION_URL as DEFAULT_VERSION_URL,
  YEAR as DEFAULT_YEAR,
} from "../public/config.js";

/* ---------- utils versi (copy dari public/lib/inject.js, tanpa depend fflate) ---------- */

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

/* ---------- /api/version ---------- */

const CACHE_TTL_VERSION = 600;

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? `public, max-age=${CACHE_TTL_VERSION}` : "no-store",
      "access-control-allow-origin": "*",
      ...extraHeaders,
    },
  });
}

async function handleVersion(request) {
  const versionUrl = DEFAULT_VERSION_URL;
  const npsn = DEFAULT_NPSN;

  try {
    const resp = await fetch(`${versionUrl}?npsn=${encodeURIComponent(npsn)}`, {
      headers: { "user-agent": "arb-web/1.0" },
    });
    if (!resp.ok) {
      return json({ error: `Gagal ambil versi: HTTP ${resp.status}` }, 502);
    }
    const text = await resp.text();
    return json({ version: parseVersion(text), source: "remote" });
  } catch (err) {
    return json({ error: `Versi gagal: ${err.message}`, source: "error" }, 502);
  }
}

/* ---------- /api/latest-source ---------- */

const GITHUB_REPO = "arv-fazriansyah/updateARB";
const GITHUB_BRANCHES = ["main", "master"];
const CACHE_TTL_SOURCE = 300;

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, HEAD, OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": `public, max-age=${CACHE_TTL_SOURCE}`,
  };
}

async function handleLatestSource(request) {
  const url = new URL(request.url);
  const branchParam = url.searchParams.get("branch");
  const branches = branchParam ? [branchParam] : GITHUB_BRANCHES;

  for (const branch of branches) {
    try {
      const archiveUrl = `https://github.com/${GITHUB_REPO}/archive/refs/heads/${branch}.zip`;
      const resp = await fetch(archiveUrl, {
        headers: { "user-agent": "arb-web/1.0" },
        redirect: "follow",
      });
      if (!resp.ok) continue;

      return new Response(resp.body, {
        status: 200,
        headers: {
          "content-type": "application/zip",
          "content-disposition": `attachment; filename="arb-source-${branch}.zip"`,
          ...corsHeaders(),
        },
      });
    } catch {
      continue;
    }
  }

  return json({ error: "Gagal mengunduh source dari GitHub" }, 502, corsHeaders());
}

/* ---------- entrypoint ---------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // CORS preflight untuk API
    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, { headers: corsHeaders() });
    }

    if (url.pathname === "/api/version") {
      if (request.method !== "GET") return json({ error: "Method tidak diizinkan" }, 405);
      return handleVersion(request);
    }

    if (url.pathname === "/api/latest-source") {
      if (request.method === "HEAD") return new Response(null, { headers: corsHeaders() });
      if (request.method !== "GET") return json({ error: "Method tidak diizinkan" }, 405, corsHeaders());
      return handleLatestSource(request);
    }

    // Semua route lain: delegasikan ke static assets (public/)
    return env.ASSETS.fetch(request);
  },
};
