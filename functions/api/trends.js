// Cloudflare Pages Function: GET /api/trends
// Google Trends RSS (geo=IN) ko server-side fetch karke JSON deta hai.
// Har item ke saath category bhi aati hai: sports | entertainment | tech | news | general
// Usage: /api/trends  ya  /api/trends?geo=IN

function categorize(k) {
  const s = " " + String(k || "").toLowerCase() + " ";
  if (/\bvs\b|\bstandings\b|match|score|trophy|\bcup\b|league|\bipl\b|\bisl\b|cricket|football|\bodi\b|\bt20\b|test series|wicket|innings|\bgoal\b|knockout|playoff|championship|grand prix|\bf1\b|badminton|kabaddi|hockey|wrestling|tennis/i.test(s)) return "sports";
  if (/box office|collection|movie|film|song|album|actor|actress|trailer|\bott\b|web series|season \d|episode|bigg?\s?boss|singer|concert|netflix|prime video|boxoffice|cinema/i.test(s)) return "entertainment";
  if (/iphone|galaxy|oneplus|samsung|xiaomi|pixel|launch|rollout|price in india|\b5g\b|\bai\b|\bapp\b|software|android|\bios\b|gadget|laptop|update/i.test(s)) return "tech";
  if (/admit card|result|sarkari|yojana|election|\bbill\b|minister|\bcm\b|\bpm\b|weather|mausam|gold|silver|share price|\bipo\b|sensex|nifty|exam|vacancy|budget|policy|supreme court|high court|virus|hospital|vaccine/i.test(s)) return "news";
  return "general";
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const geo = (url.searchParams.get("geo") || "IN").toUpperCase().slice(0, 2);
  const cat = (url.searchParams.get("cat") || "all").toLowerCase();
  const rssUrl = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;

  try {
    const res = await fetch(rssUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LiveTrends/1.0)" },
      cf: { cacheTtl: 600, cacheEverything: true },
    });
    if (!res.ok) throw new Error("RSS fetch failed: " + res.status);
    const xml = await res.text();

    const items = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/g;
    let m;
    while ((m = itemRe.exec(xml)) !== null && items.length < 100) {
      const body = m[1];
      const title = (/<title>([\s\S]*?)<\/title>/.exec(body)?.[1] || "").trim();
      const traffic = (/<(?:ht:)?approx_traffic>([\s\S]*?)<\/(?:ht:)?approx_traffic>/.exec(body)?.[1] || "").trim();
      const pubDate = (/<pubDate>([\s\S]*?)<\/pubDate>/.exec(body)?.[1] || "").trim();
      if (title && title.length > 1) items.push({ k: title, c: categorize(title), traffic, pubDate });
    }

    const filtered = cat === "all" ? items : items.filter((o) => o.c === cat);

    return Response.json(
      { ok: true, geo, cat, count: filtered.length, updatedAt: new Date().toISOString(), items: filtered },
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=600",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return Response.json(
      { ok: false, error: String((err && err.message) || err) },
      { status: 502, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
