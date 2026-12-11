// Live Trends — shared frontend (Cloudflare Pages / GitHub Pages)
// Har page me use hota hai. Page khud window.SITE_CATEGORY set karta hai:
// 'all' | 'sports' | 'entertainment' | 'tech' | 'news' | 'general'
window.SITE_CATEGORY = window.SITE_CATEGORY || "all";

let DATA = [];
let shown = 40;
let query = "";

function slugify(s) {
  return String(s || "").toLowerCase().trim()
    .replace(/\s+/g, "-").replace(/-+/g, "-")
    .slice(0, 100).replace(/^-|-$/g, "") || "trend-" + Date.now();
}

function categorize(k) {
  const s = " " + String(k || "").toLowerCase() + " ";
  if (/\bvs\b|\bstandings\b|match|score|trophy|\bcup\b|league|\bipl\b|\bisl\b|cricket|football|\bodi\b|\bt20\b|test series|wicket|innings|\bgoal\b|knockout|playoff|championship|grand prix|\bf1\b|badminton|kabaddi|hockey|wrestling|tennis/i.test(s)) return "sports";
  if (/box office|collection|movie|film|song|album|actor|actress|trailer|\bott\b|web series|season \d|episode|bigg?\s?boss|singer|concert|netflix|prime video|boxoffice|cinema/i.test(s)) return "entertainment";
  if (/iphone|galaxy|oneplus|samsung|xiaomi|pixel|launch|rollout|price in india|\b5g\b|\bai\b|\bapp\b|software|android|\bios\b|gadget|laptop|update/i.test(s)) return "tech";
  if (/admit card|result|sarkari|yojana|election|\bbill\b|minister|\bcm\b|\bpm\b|weather|mausam|gold|silver|share price|\bipo\b|sensex|nifty|exam|vacancy|budget|policy|supreme court|high court|virus|hospital|vaccine/i.test(s)) return "news";
  return "general";
}

async function init() {
  window._homeTitle = document.title;
  const _md = document.querySelector('meta[name="description"]');
  window._homeDesc = _md ? _md.content : "";
  try { DATA = await (await fetch("./trends.json")).json(); }
  catch (e) { DATA = [{ k: "mohun bagan vs bengaluru" }]; }
  DATA = DATA.map((o) => ({ k: o.k, s: o.s || slugify(o.k), c: categorize(o.k), traffic: o.traffic || "" }));
  const sp = new URLSearchParams(location.search);
  const slug = sp.get("post");
  if (slug) openSlug(slug);
  const si = document.getElementById("search");
  if (si) si.addEventListener("input", (e) => { query = e.target.value.toLowerCase(); shown = 40; render(); });
  render();
  refreshRSS();
}

// Fetch with timeout taaki latke hue proxy page load na rokein
async function fetchTimeout(url, ms, opts) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...(opts || {}), signal: c.signal }); }
  finally { clearTimeout(t); }
}

function catName(c) {
  return { sports: "Sports", entertainment: "Entertainment", tech: "Tech", news: "News", general: "General", all: "All" }[c] || c;
}

async function refreshRSS() {
  const st = document.getElementById("autoStatus");
  try {
    let fresh = [];
    // 1) Cloudflare Function (server-side, category ke saath) — sabse pehle.
    //    Sirf JSON response maano; 404/HTML (jaise GitHub Pages) par chupchaap aage badho.
    try {
      const jr = await fetchTimeout("./api/trends?geo=IN&cat=all", 8000, { headers: { Accept: "application/json" } });
      const ct = (jr.headers.get("content-type") || "").toLowerCase();
      if (jr.ok && ct.includes("json")) {
        const jd = await jr.json();
        if (jd && jd.ok && Array.isArray(jd.items) && jd.items.length) {
          fresh = jd.items.filter((o) => o.k && o.k.trim().length > 1)
            .map((o) => ({ k: o.k.trim(), s: slugify(o.k), c: o.c || categorize(o.k), traffic: o.traffic || "" }));
        }
      }
    } catch (e) {}
    // 2) Fallback: direct RSS + public proxies (sirf jab /api na ho, jaise GitHub Pages)
    if (!fresh.length) {
      const proxies = [
        "https://api.allorigins.win/raw?url=",
        "https://corsproxy.io/?url=",
      ];
      let xml = null;
      try {
        const direct = await fetchTimeout("https://trends.google.com/trending/rss?geo=IN", 6000);
        if (direct.ok) xml = await direct.text();
      } catch (e) {}
      for (const p of proxies) {
        if (xml) break;
        try {
          const r = await fetchTimeout(p + encodeURIComponent("https://trends.google.com/trending/rss?geo=IN"), 6000);
          if (r.ok) { const t = await r.text(); if (t.includes("<item")) xml = t; }
        } catch (e) {}
      }
      if (!xml) throw new Error("empty RSS");
      const doc = new DOMParser().parseFromString(xml, "text/xml");
      const items = [...doc.querySelectorAll("item")];
      if (!items.length) throw new Error("empty RSS");
      for (const it of items) {
        const t = it.querySelector("title")?.textContent?.trim();
        if (!t || t.length < 2) continue;
        const traffic = it.getElementsByTagName("ht:approx_traffic")[0]?.textContent?.trim() || "";
        fresh.push({ k: t, s: slugify(t), c: categorize(t), traffic });
      }
    }
    if (!fresh.length) throw new Error("empty RSS");
    const seen = new Set();
    const merged = [];
    for (const o of [...fresh, ...DATA]) {
      if (seen.has(o.s)) continue;
      seen.add(o.s);
      merged.push(o);
    }
    DATA = merged;
    render();
    if (st) {
      const n = window.SITE_CATEGORY === "all" ? fresh.length : fresh.filter((o) => o.c === window.SITE_CATEGORY).length;
      st.textContent = "● Live: " + n + " new (" + new Date().toLocaleTimeString("hi-IN", {hour:"2-digit",minute:"2-digit"}) + ")";
    }
  } catch (e) {
    if (st) st.textContent = "● Showing saved list";
  }
}

function filtered() {
  let d = window.SITE_CATEGORY === "all" ? DATA : DATA.filter((o) => o.c === window.SITE_CATEGORY);
  if (query) d = d.filter((o) => o.k.toLowerCase().includes(query));
  return d;
}

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function render() {
  const el = document.getElementById("list");
  if (!el) return;
  const list = filtered().slice(0, shown);
  el.innerHTML = list.map((o) =>
    `<li><a href="?post=${encodeURIComponent(o.s)}" data-slug="${esc(o.s)}">${esc(o.k)}</a>` +
    (o.traffic ? ` <small style="color:#15803d">· ${esc(o.traffic)}</small>` : "") +
    (window.SITE_CATEGORY === "all" && o.c !== "general" ? ` <small style="color:#666">[${catName(o.c)}]</small>` : "") +
    `</li>`
  ).join("") || "<li>Koi keyword nahi mila. Refresh now dabao.</li>";
  const more = document.getElementById("more");
  if (more) more.style.display = filtered().length > shown ? "" : "none";
  el.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); openSlug(a.dataset.slug); });
  });
}

function showMore() { shown += 300; render(); }

function openSlug(slug) {
  let item = DATA.find((o) => o.s === slug);
  if (!item) {
    const k = decodeURIComponent(slug).replace(/-/g, " ");
    item = { k, s: slug, c: categorize(k), traffic: "" };
  }
  document.getElementById("home").style.display = "none";
  document.getElementById("post").style.display = "";
  document.getElementById("ph1").textContent = item.k + " Live Update";
  document.getElementById("pk1").textContent = item.k;
  document.getElementById("pk2").textContent = item.k;
  document.getElementById("fq1").textContent = item.k + " kyun trend kar raha hai?";
  document.getElementById("pmeta").textContent = catName(item.c) + " · Trending in India · " + new Date().toLocaleDateString("hi-IN");
  document.title = item.k + " Live Update 2026";
  try { history.pushState({ slug }, "", "?post=" + encodeURIComponent(slug)); } catch (e) {}
  window.scrollTo(0, 0);
  // Har ?post= page ka apna canonical + unique meta description (duplicate-nahi)
  const postUrl = location.origin + location.pathname + "?post=" + encodeURIComponent(slug);
  let can = document.querySelector('link[rel="canonical"]');
  if (!can) { can = document.createElement("link"); can.rel = "canonical"; document.head.appendChild(can); }
  can.href = postUrl;
  const postDesc = item.k + " ka latest live update: score, news aur FAQs Hindi me. Trending search ki taaza jankari.";
  let md = document.querySelector('meta[name="description"]');
  if (!md) { md = document.createElement("meta"); md.name = "description"; document.head.appendChild(md); }
  md.content = postDesc;
  const w = item.k.split(" ")[0].toLowerCase();
  const rel = DATA.filter((o) => o.s !== item.s && (o.c === item.c || o.k.toLowerCase().startsWith(w))).slice(0, 10);
  document.getElementById("rel").innerHTML = rel.map((o) =>
    `<div><a href="?post=${encodeURIComponent(o.s)}" data-r="${esc(o.s)}">${esc(o.k)}</a></div>`
  ).join("");
  document.querySelectorAll("#rel a").forEach((a) =>
    a.addEventListener("click", (e) => { e.preventDefault(); openSlug(a.dataset.r); }));
  let old = document.getElementById("jld");
  if (old) old.remove();
  const s = document.createElement("script");
  s.id = "jld"; s.type = "application/ld+json";
  s.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "NewsArticle", headline: item.k + " Live Update", articleSection: catName(item.c), inLanguage: "hi" },
      { "@type": "FAQPage", mainEntity: [
        { "@type": "Question", name: item.k + " kyun trend kar raha hai?", acceptedAnswer: { "@type": "Answer", text: "Search badhne ki wajah se trend kar raha hai. Taaza jankari isi page par milti hai." } },
        { "@type": "Question", name: item.k + " ki latest jankari kahan milegi?", acceptedAnswer: { "@type": "Answer", text: "Isi page par. Bookmark karke refresh karte raho." } }
      ]}
    ]
  });
  document.head.appendChild(s);
}

function goHome() {
  document.getElementById("post").style.display = "none";
  document.getElementById("home").style.display = "";
  try { history.pushState({}, "", location.pathname); } catch (e) {}
  window.scrollTo(0, 0);
  // Wapas home par: canonical + title + description reset
  const homeUrl = location.origin + location.pathname;
  let can = document.querySelector('link[rel="canonical"]');
  if (can) can.href = homeUrl;
  if (window._homeTitle) document.title = window._homeTitle;
  const md = document.querySelector('meta[name="description"]');
  if (md && window._homeDesc) md.content = window._homeDesc;
}

window.showMore = showMore;
window.goHome = goHome;
window.refreshRSS = refreshRSS;
init();
