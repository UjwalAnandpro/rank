# Live Trends — Cloudflare Pages build

Category-wise trending site. Source: Google Trends RSS (geo=IN).

## Pages
- `index.html` — Home (sab categories + search + FAQ)
- `sports.html` — Sports (match, score, cricket, football)
- `entertainment.html` — movies, songs, OTT
- `tech.html` — launch, price, update
- `news.html` — result, yojana, weather, market
- `faq.html` — FAQs (FAQ schema included)
- `site.js` — shared logic: category detect, RSS merge, search, ?post= pages

## SEO / feed files
- `robots.txt` — `YOUR-DOMAIN` ko apni domain se replace karo
- `sitemap.xml` — static (top 300). Live: `/api/sitemap`
- `rss.xml` — static snapshot. Live: `/api/feed`
- `llms.txt` — AI crawlers ke liye info
- `google968c2616947f038a.html` + meta tag — Search Console verification

## APIs (Cloudflare Pages Functions)
- `GET /api/trends?geo=IN&cat=all` — live JSON (cat: all|sports|entertainment|tech|news|general)
- `GET /api/feed` — live RSS XML
- `GET /api/sitemap` — live XML sitemap

## Cloudflare Pages deploy
1. Dashboard → Workers & Pages → Create → Pages → Upload assets ya Git connect
2. Build command khali, output `/`
3. `YOUR-DOMAIN` replace karo: `robots.txt`, `sitemap.xml`, `rss.xml` me
4. Search Console me `https://domain/api/sitemap` submit karo

## GitHub Pages note
`functions/` aur `_headers` wahan ignore hote hain — RSS allorigins fallback se chalega.
