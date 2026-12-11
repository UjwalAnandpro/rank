// Cloudflare Pages Function: GET /api/sitemap
// Live XML sitemap — static pages + fresh trending ?post= URLs.
// Search Console me https://YOUR-DOMAIN/api/sitemap submit kar sakte ho.

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const origin = reqUrl.origin;
  const geo = (reqUrl.searchParams.get("geo") || "IN").toUpperCase().slice(0, 2);

  const pages = ["index.html", "sports.html", "entertainment.html", "tech.html", "news.html", "faq.html", "indexing-guide.html"];
  let urls = pages.map((p) => `  <url><loc>${origin}/${p}</loc><changefreq>hourly</changefreq><priority>0.8</priority></url>`);

  try {
    const res = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LiveTrends/1.0)" },
      cf: { cacheTtl: 1800, cacheEverything: true },
    });
    if (res.ok) {
      const xml = await res.text();
      const itemRe = /<item>([\s\S]*?)<\/item>/g;
      let m, n = 0;
      while ((m = itemRe.exec(xml)) !== null && n < 200) {
        const title = (/<title>([\s\S]*?)<\/title>/.exec(m[1])?.[1] || "").trim();
        if (!title || title.length < 2) continue;
        const slug = title.toLowerCase().trim().replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 100);
        urls.push(`  <url><loc>${origin}/?post=${encodeURIComponent(slug)}</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`);
        n++;
      }
    }
  } catch (e) {}

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.join("\n") + `\n</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1800" },
  });
}
