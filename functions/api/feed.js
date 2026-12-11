// Cloudflare Pages Function: GET /api/feed
// Live RSS feed (Google Trends IN se). Readers ke liye.
// Usage: /api/feed  ya  /api/feed?geo=IN

function escXml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const geo = (reqUrl.searchParams.get("geo") || "IN").toUpperCase().slice(0, 2);
  const origin = reqUrl.origin;

  try {
    const res = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LiveTrends/1.0)" },
      cf: { cacheTtl: 600, cacheEverything: true },
    });
    if (!res.ok) throw new Error("RSS fetch failed: " + res.status);
    const xml = await res.text();

    const out = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/g;
    let m;
    while ((m = itemRe.exec(xml)) !== null && out.length < 50) {
      const body = m[1];
      const title = (/<title>([\s\S]*?)<\/title>/.exec(body)?.[1] || "").trim();
      if (!title || title.length < 2) continue;
      const slug = title.toLowerCase().trim().replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 100);
      const pubDate = (/<pubDate>([\s\S]*?)<\/pubDate>/.exec(body)?.[1] || "").trim();
      out.push({ title, slug, pubDate });
    }

    const itemsXml = out.map((o) =>
      `    <item>\n      <title>${escXml(o.title)}</title>\n      <link>${escXml(origin + "/?post=" + encodeURIComponent(o.slug))}</link>\n      <guid>${escXml(origin + "/?post=" + encodeURIComponent(o.slug))}</guid>\n` +
      (o.pubDate ? `      <pubDate>${escXml(o.pubDate)}</pubDate>\n` : "") +
      `      <description>${escXml(o.title + " live update")}</description>\n    </item>`
    ).join("\n");

    const rss =
      `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>Live Trends — India</title>\n` +
      `    <link>${escXml(origin + "/")}</link>\n    <description>Live trending searches, India</description>\n` +
      `    <language>hi</language>\n${itemsXml}\n  </channel>\n</rss>`;

    return new Response(rss, {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" },
    });
  } catch (err) {
    return new Response("feed unavailable", { status: 502 });
  }
}
