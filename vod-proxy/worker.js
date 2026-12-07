// Cloudflare Worker: 影视源聚合代理
// 源列表内嵌，优先使用实测可用的“建安”源；可用 SOURCES_URL 环境变量覆盖为 GitHub 上的 sources.json

const FALLBACK_SOURCES = [
  "http://154.219.117.232:9981/jacloudapi.php/provide/vod", // 实测可用，放第一
  "https://cj.lziapi.com/api.php/provide/vod/",
  "https://jszyapi.com/api.php/provide/vod/",
  "http://tyyszy.com/api.php/provide/vod",
  "https://api.apibdzy.com/api.php/provide/vod",
  "https://ffzy.tv/api.php/provide/vod/",
  "https://bfzyapi.com/api.php/provide/vod",
  "https://hhzyapi.com/api.php/provide/vod",
  "https://api.guangsuapi.com/api.php/provide/vod",
  "https://lzizy1.com/api.php/provide/vod",
  "http://caiji.dyttzyapi.com/api.php/provide/vod",
  "http://sdzyapi.com/api.php/provide/vod",
  "http://cj.ffzyapi.com/api.php/provide/vod",
  "https://api.xinlangapi.com/xinlangapi.php/provide//vod",
  "https://bfzyapi.com/api.php/provide/vod/from/bfzym3u8"
];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS }
  });
}

async function fetchWithTimeout(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getSources(env, ctx) {
  if (!env.SOURCES_URL) return FALLBACK_SOURCES;

  const cacheKey = new Request(env.SOURCES_URL, { method: "GET" });
  const cached = await caches.default.match(cacheKey);
  if (cached) {
    try {
      const arr = await cached.json();
      if (Array.isArray(arr) && arr.length) return arr;
    } catch {}
  }

  try {
    const r = await fetchWithTimeout(env.SOURCES_URL, 8000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const cfg = await r.json();
    const rawSites = cfg.sites || cfg;
    const list = rawSites
      .map((x) => {
        if (typeof x === "string") return x;
        if (x && x.url && !x.kind) return x.url;
        return null;
      })
      .filter(Boolean);
    if (!list.length) return FALLBACK_SOURCES;

    const out = new Response(JSON.stringify(list), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=600"
      }
    });
    ctx.waitUntil(caches.default.put(cacheKey, out.clone()));
    return list;
  } catch {
    return FALLBACK_SOURCES;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return json({ ok: true, time: new Date().toISOString() });
    }

    if (url.pathname === "/sources") {
      const sources = await getSources(env, ctx);
      return json({ count: sources.length, sources });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const qs = url.search || "?ac=list";

    if (!/\/vod\/?$/.test(url.pathname)) {
      return json({
        usage: [
          "/health",
          "/sources",
          "/vod?ac=list",
          "/vod?ac=detail&ids=141",
          "/vod?wd=关键词"
        ]
      });
    }

    const cacheKey = new Request(new URL(`/vod${qs}`, url.origin).toString(), {
      method: "GET"
    });
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;

    const sources = await getSources(env, ctx);
    let lastError = "";

    for (const src of sources) {
      try {
        const sep = src.includes("?") ? "&" : "?";
        const target = `${src}${sep}${qs.slice(1)}`;
        const r = await fetchWithTimeout(target, 7000);
        if (!r.ok) throw new Error("HTTP " + r.status);
        const text = await r.text();
        const data = JSON.parse(text);
        if (data.code === 1 && data.list !== undefined) {
          const out = new Response(text, {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=300",
              ...CORS
            }
          });
          ctx.waitUntil(caches.default.put(cacheKey, out.clone()));
          return out;
        }
      } catch (e) {
        lastError = String(e);
      }
    }

    return json({ code: 0, msg: "all sources down", lastError }, 502);
  }
};
