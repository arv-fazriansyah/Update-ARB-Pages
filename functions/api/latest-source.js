// Pages Function: /api/latest-source
// Proxy GitHub archive ZIP dengan CORS headers.
// Return full archive, client-side filter untuk folder ARB 2027.
const GITHUB_REPO = "arv-fazriansyah/updateARB";
const GITHUB_BRANCHES = ["main", "master"];
const CACHE_TTL = 300; // 5 menit edge cache

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, HEAD, OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": `public, max-age=${CACHE_TTL}`,
  };
}

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders() });
}

export async function onRequestHead() {
  return new Response(null, { headers: corsHeaders() });
}

async function fetchGitHubArchive(branch) {
  const url = `https://github.com/${GITHUB_REPO}/archive/refs/heads/${branch}.zip`;
  const resp = await fetch(url, {
    headers: { "user-agent": "arb-web/1.0" },
    redirect: "follow",
  });
  return resp;
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const branchParam = url.searchParams.get("branch");

  const branches = branchParam ? [branchParam] : GITHUB_BRANCHES;

  for (const branch of branches) {
    try {
      const resp = await fetchGitHubArchive(branch);

      if (!resp.ok) {
        console.warn(`GitHub archive ${branch}: HTTP ${resp.status}`);
        continue;
      }

      // Stream response langsung ke client dengan CORS headers
      return new Response(resp.body, {
        status: 200,
        headers: {
          "content-type": "application/zip",
          "content-disposition": `attachment; filename="arb-source-${branch}.zip"`,
          ...corsHeaders(),
        },
      });
    } catch (err) {
      console.warn(`GitHub archive ${branch} failed:`, err);
      continue;
    }
  }

  return new Response(JSON.stringify({ error: "Gagal mengunduh source dari GitHub" }), {
    status: 502,
    headers: { "content-type": "application/json", ...corsHeaders() },
  });
}