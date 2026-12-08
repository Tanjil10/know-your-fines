// Home page. Everything here is drawn from site/data/insights.js (written by
// src/analysis.py), so the page updates when the data does. No figures are typed
// into the HTML. Text from the data goes in with textContent; the only HTML strings
// below are the fixed icon drawings written in this file.
(function () {
  "use strict";
  const D = window.INSIGHTS;
  const $ = (sel) => document.querySelector(sel);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- notice -> record: highlight matching parts (works without data) ----------
  const linked = document.querySelectorAll("[data-k]");
  function light(key, on) {
    linked.forEach((n) => n.classList.toggle("on", on && n.dataset.k === key));
  }
  linked.forEach((n) => {
    n.addEventListener("pointerenter", () => light(n.dataset.k, true));
    n.addEventListener("pointerleave", () => light(n.dataset.k, false));
    n.addEventListener("focus", () => light(n.dataset.k, true));
    n.addEventListener("blur", () => light(n.dataset.k, false));
    n.addEventListener("click", () => light(n.dataset.k, true));
  });

  // ---------- reveal sections as they scroll into view ----------
  if (!reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { threshold: 0.12 });
    document.querySelectorAll(".map-wrap, .rule, .cta-band")
      .forEach((n) => { n.classList.add("reveal"); io.observe(n); });
  }

  if (!D) return; // without data the page still reads fine, with dashes

  const int = new Intl.NumberFormat("en-CA");
  const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", notation: "compact", maximumFractionDigits: 1 });
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const o = D.outliers;
  const nViol = D["04_by_category"].reduce((a, r) => a + r.n_violations, 0);

  // ---------- stats band, counting up once visible ----------
  const statVals = {
    n: [o.n_penalties, (x) => int.format(Math.round(x))],
    v: [nViol, (x) => int.format(Math.round(x))],
    med: [o.median_all, (x) => money.format(Math.round(x))],
    total: [o.total_all, (x) => compact.format(x)],
  };
  function countUp(node) {
    const [target, fmt] = statVals[node.dataset.count];
    if (reduceMotion) { node.textContent = fmt(target); return; }
    const t0 = performance.now(), dur = 1200;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(target * ease);
      if (k < 1) requestAnimationFrame(step); else node.textContent = fmt(target);
    };
    requestAnimationFrame(step);
  }
  const statNodes = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { countUp(e.target); io.unobserve(e.target); }
    });
    statNodes.forEach((n) => io.observe(n));
  } else statNodes.forEach(countUp);

  // The old sector explorer is replaced by "Start here" (assets/guide.js).

  // ---------- province tile map ----------
  const PROV = [
    ["YT", "Yukon", 1, 0], ["NT", "Northwest Territories", 2, 0], ["NU", "Nunavut", 3, 0],
    ["BC", "British Columbia", 0, 1], ["AB", "Alberta", 1, 1], ["SK", "Saskatchewan", 2, 1], ["MB", "Manitoba", 3, 1],
    ["ON", "Ontario", 4, 1], ["QC", "Quebec", 5, 1], ["NL", "Newfoundland and Labrador", 7, 1],
    ["NB", "New Brunswick", 5, 2], ["PE", "Prince Edward Island", 6, 2], ["NS", "Nova Scotia", 7, 2],
  ];
  const byProv = Object.fromEntries(D["03_by_province"].map((r) => [r.province, r]));
  const map = $("#tilemap"), mapPanel = $("#map-panel");
  let mode = "count", chosen = "ON";
  map.style.gridTemplateRows = "repeat(3, auto)";
  const tiles = PROV.map(([code, name, col, row]) => {
    const t = el("button", "tile");
    t.type = "button";
    t.style.gridColumn = String(col + 1);
    t.style.gridRow = String(row + 1);
    t.dataset.code = code;
    t.addEventListener("click", () => { chosen = code; draw(); });
    map.append(t);
    return t;
  });
  function draw() {
    const vals = PROV.map(([c]) => (byProv[c] ? (mode === "count" ? byProv[c].n_penalties : byProv[c].total_amount_cad) : 0));
    const max = Math.max(...vals);
    tiles.forEach((t, i) => {
      const [code, name] = PROV[i];
      const v = vals[i];
      // amounts span four orders of magnitude, so dollars are shaded on a log scale
      const k = !v ? 0 : mode === "count" ? v / max : Math.log10(v) / Math.log10(max);
      const pct = v ? Math.round(18 + 82 * k) : 0;
      t.style.background = v ? `color-mix(in srgb, var(--series) ${pct}%, var(--track))` : "";
      t.style.color = pct > 55 ? "#fff" : "";
      t.replaceChildren(el("span", null, code), el("small", null, v ? (mode === "count" ? int.format(v) : compact.format(v)) : "0"));
      t.setAttribute("aria-label", `${name}: ${v ? (mode === "count" ? `${v} penalties` : money.format(v)) : "no penalties"}`);
      t.setAttribute("aria-pressed", String(code === chosen));
    });
    const r = byProv[chosen];
    const name = PROV.find((p) => p[0] === chosen)[1];
    const parts = [el("span", "kicker", "Selected"), el("h3", "mp-name", name)];
    if (r) {
      const st = el("div", "mp-stats");
      const add = (l, v) => { const d = el("div"); d.append(el("span", null, l), el("b", null, v)); st.append(d); };
      add("Penalty notices", int.format(r.n_penalties));
      add("Share of all notices", `${r.pct_of_penalties}%`);
      add("Total imposed", money.format(r.total_amount_cad));
      const a = el("a", "btn btn-dark", `See ${r.n_penalties === 1 ? "the notice" : `these ${r.n_penalties} notices`} →`);
      a.href = `dataset.html?province=${chosen}`;
      parts.push(st, a);
    } else {
      parts.push(el("p", "sp-lead", "No published penalty notice names a business based here."));
    }
    mapPanel.replaceChildren(...parts);
  }
  document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.m;
    document.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  draw();
  const unplaced = D["03_by_province"].filter((r) => !PROV.some((p) => p[0] === r.province));
  if (unplaced.length) {
    $("#map-note").textContent = "Not on the map: " + unplaced.map((r) =>
      `${r.n_penalties} notice${r.n_penalties === 1 ? "" : "s"} ${r.province === "(not stated)" ? "with no province stated" : `listed as “${r.province}”`}`).join("; ") +
      ". Dollar shading uses a log scale, because a single penalty can be larger than all the others in a province put together.";
  }

  // ---------- the rules in plain English ----------
  // The plain summaries live in assets/ask.js (shared with the search). Not legal advice.
  const DEFS = (window.KYF && window.KYF.DEFS) || {};

  const cats = {};
  for (const r of D["04_by_category"]) {
    (cats[r.category] ||= { n: 0, parts: [] }).n += r.n_violations;
    if (r.subcategory !== r.category) cats[r.category].parts.push([r.subcategory, r.n_violations]);
  }
  const rules = $("#rules");
  for (const [name, c] of Object.entries(cats).sort((a, b) => b[1].n - a[1].n)) {
    const card = el("article", "rule panel");
    card.append(el("span", "count", int.format(c.n)), el("h3", null, name),
      el("p", null, DEFS[name] || "See FINTRAC's guidance for what this obligation requires."));
    if (c.parts.length) {
      const parts = el("div", "parts");
      for (const [sub, n] of c.parts.sort((a, b) => b[1] - a[1])) parts.append(el("span", null, `${sub} · ${n}`));
      card.append(parts);
    }
    const a = el("a", null, `See penalties citing it →`);
    a.href = `dataset.html?category=${encodeURIComponent(name)}`;
    card.append(a);
    card.setAttribute("aria-label", `${name}: ${c.n} violations`);
    rules.append(card);
  }
})();
