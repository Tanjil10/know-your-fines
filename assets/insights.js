// Insights page: draws the charts from site/data/insights.js (written by src/analysis.py).
// Plain HTML marks, no chart library. Every value is also in the chart's table view,
// tooltips only add detail, and all text from the data goes in with textContent.
(function () {
  "use strict";

  const D = window.INSIGHTS;
  const $ = (sel) => document.querySelector(sel);
  if (!D) {
    $("#ins-status").textContent = "The data file is missing. Run src/analysis.py to create site/data/insights.js.";
    return;
  }

  const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", notation: "compact", maximumFractionDigits: 1 });
  const int = new Intl.NumberFormat("en-CA");

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "style") n.style.cssText = v;
      else if (k.startsWith("aria-") || k === "tabindex" || k === "role" || k === "scope") n.setAttribute(k, v);
      else n[k] = v;
    }
    for (const k of kids) if (k != null) n.append(k);
    return n;
  }

  // ---- status ---------------------------------------------------------------
  const rec = D.records || {};
  const total = Object.values(rec).reduce((a, b) => a + b, 0);
  const verified = total - (rec.parsed || 0);
  $("#ins-status").textContent = verified === total
    ? `All ${total} records were verified against FINTRAC's notices (an AI-assisted check, not a manual one). Figures as of ${D.generated}.`
    : `${verified} of ${total} records verified so far; the rest were read by a parser and may contain errors. Figures as of ${D.generated}.`;

  // ---- tooltip (one element, positioned near the hovered or focused mark) ----
  const tip = $("#viz-tooltip");
  function showTip(target, lines) {
    tip.replaceChildren(...lines.map(([value, label], i) =>
      el("div", { class: i === 0 ? "tip-head" : "tip-row" },
        el("strong", { textContent: value }), label ? el("span", { textContent: " " + label }) : null)));
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    let x = r.left + r.width / 2 - t.width / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - t.width - 8));
    let y = r.top - t.height - 8;
    if (y < 8) y = r.bottom + 8;
    tip.style.left = `${x + window.scrollX}px`;
    tip.style.top = `${y + window.scrollY}px`;
  }
  const hideTip = () => { tip.hidden = true; };
  function hoverable(node, lines, label) {
    node.tabIndex = 0;
    node.setAttribute("aria-label", label);
    node.addEventListener("pointerenter", () => showTip(node, lines));
    node.addEventListener("pointerleave", hideTip);
    node.addEventListener("focus", () => showTip(node, lines));
    node.addEventListener("blur", hideTip);
  }

  // ---- table view -----------------------------------------------------------
  function table(target, cols, rows) {
    const t = el("table", {},
      el("thead", {}, el("tr", {}, ...cols.map((c) => el("th", { scope: "col", textContent: c.label, class: c.num ? "num" : "" })))),
      el("tbody", {}, ...rows.map((r) => el("tr", {}, ...cols.map((c) =>
        el("td", { textContent: c.fmt ? c.fmt(r[c.key]) : (r[c.key] ?? ""), class: c.num ? "num" : "" }))))));
    target.replaceChildren(el("div", { class: "table-scroll" }, t));
  }

  // ---- stat tiles -------------------------------------------------------------
  const o = D.outliers;
  const nViol = D["04_by_category"].reduce((a, r) => a + r.n_violations, 0);
  const tiles = [
    ["Penalty notices", int.format(o.n_penalties), null],
    ["Violations", int.format(nViol), null],
    ["Median penalty", money.format(o.median_all), `${money.format(o.median_without_outliers)} without the ${o.n_outliers} very large penalties`],
    ["Total imposed", compact.format(o.total_all), `${compact.format(o.total_outliers)} of it in ${o.n_outliers} penalties`],
  ];
  $("#kpis").replaceChildren(...tiles.map(([label, value, sub]) =>
    el("div", { class: "kpi" }, el("div", { class: "kpi-label", textContent: label }),
      el("div", { class: "kpi-value", textContent: value }), sub ? el("div", { class: "kpi-sub", textContent: sub }) : null)));

  // ---- ranked horizontal bars (one hue; value at the tip) ---------------------
  function rankedBars(target, rows) {
    const max = Math.max(...rows.map((r) => r.value));
    target.replaceChildren(el("div", { class: "hbars", role: "list" }, ...rows.map((r) => {
      const bar = el("div", { class: "hbar-fill", style: `width:${(100 * r.value / max).toFixed(2)}%` });
      const row = el("div", { class: "hbar-row", role: "listitem" },
        el("div", { class: "hbar-label" }, el("span", { textContent: r.label }),
          r.sub ? el("small", { textContent: r.sub }) : null),
        el("div", { class: "hbar-track" }, bar, el("span", { class: "hbar-value", textContent: r.valueText })));
      hoverable(row, r.tip, `${r.label}: ${r.valueText}`);
      return row;
    })));
  }

  // Sector
  const sectors = D["01_by_sector"];
  rankedBars($('[data-chart="sector"]'), sectors.map((s) => ({
    label: s.sector, value: s.n_penalties, valueText: int.format(s.n_penalties),
    tip: [[int.format(s.n_penalties), `penalties (${s.pct_of_penalties}%)`],
          [money.format(s.median_amount_cad), "median penalty"],
          [int.format(s.n_violations), "violations"]],
  })));
  table($('[data-table="sector"]'), [
    { key: "sector", label: "Sector" }, { key: "n_penalties", label: "Penalties", num: true },
    { key: "pct_of_penalties", label: "% of penalties", num: true },
    { key: "n_violations", label: "Violations", num: true },
    { key: "median_amount_cad", label: "Median penalty", num: true, fmt: (v) => money.format(v) },
    { key: "total_amount_cad", label: "Total imposed", num: true, fmt: (v) => money.format(v) },
  ], sectors);

  // Compliance-program share: a meter per sector (same-ramp track)
  const prog = D["05_program_failures_by_sector"];
  const all = prog.find((r) => r.sector === "(all sectors)");
  const bySector = prog.filter((r) => r.sector !== "(all sectors)");
  const meters = el("div", { class: "meters", role: "list" },
    ...[all, ...bySector].map((r) => {
      const isAll = r === all;
      const label = isAll ? "All sectors" : r.sector;
      const row = el("div", { class: "meter-row" + (isAll ? " meter-all" : ""), role: "listitem" },
        el("div", { class: "meter-label" }, el("span", { textContent: label }),
          el("span", { class: "meter-n", textContent: ` ${r.n_with_program_failure} of ${r.n_penalties}` })),
        el("div", { class: "meter-track" }, el("div", { class: "meter-fill", style: `width:${r.pct_with_program_failure}%` })),
        el("div", { class: "meter-value", textContent: `${r.pct_with_program_failure}%` }));
      hoverable(row, [[`${r.pct_with_program_failure}%`, `of ${label.toLowerCase()} penalties`],
                      [`${r.n_with_program_failure} of ${r.n_penalties}`, "penalties"]],
                `${label}: ${r.pct_with_program_failure}% (${r.n_with_program_failure} of ${r.n_penalties} penalties)`);
      return row;
    }));
  $('[data-chart="program"]').replaceChildren(meters,
    el("p", { class: "viz-note", textContent: "Sectors with one or two penalties show 0% or 100% by arithmetic; read their counts, not the percentage." }));
  table($('[data-table="program"]'), [
    { key: "sector", label: "Sector" }, { key: "n_penalties", label: "Penalties", num: true },
    { key: "n_with_program_failure", label: "With a compliance-program violation", num: true },
    { key: "pct_with_program_failure", label: "%", num: true },
    { key: "n_with_str_failure", label: "With a suspicious-transaction reporting violation", num: true },
    { key: "pct_with_str_failure", label: "%", num: true },
  ], prog);

  // Violations by type
  const cats = [...D["04_by_category"]].sort((a, b) => b.n_violations - a.n_violations);
    rankedBars($('[data-chart="category"]'), cats.map((r) => ({
    label: r.subcategory, sub: r.category === r.subcategory ? null : r.category, value: r.n_violations, valueText: int.format(r.n_violations),
    tip: [[int.format(r.n_violations), `violations (${r.pct_of_violations}%)`],
          [int.format(r.n_penalties_with_it), `penalties include it (${r.pct_of_penalties}%)`],
          [`${r.n_very_serious} / ${r.n_serious} / ${r.n_minor}`, "very serious / serious / minor (where stated)"]],
  })));
  table($('[data-table="category"]'), [
    { key: "category", label: "Category" }, { key: "subcategory", label: "Subcategory" },
    { key: "n_violations", label: "Violations", num: true }, { key: "pct_of_violations", label: "% of violations", num: true },
    { key: "n_penalties_with_it", label: "Penalties with it", num: true },
    { key: "n_very_serious", label: "Very serious", num: true }, { key: "n_serious", label: "Serious", num: true },
    { key: "n_minor", label: "Minor", num: true }, { key: "n_severity_not_stated", label: "Not stated", num: true },
  ], cats);

  // Heatmap: sector x obligation category. The number is the count of violations;
  // the shade is that count as a share of the sector's own violations (one hue, light to dark).
  const cells = D["06_category_by_sector"] || [];
  if (cells.length) {
    const sectorOrder = sectors.map((s) => s.sector).filter((s) => cells.some((c) => c.sector === s));
    const catTotals = {};
    for (const c of cells) catTotals[c.category] = (catTotals[c.category] || 0) + c.n_violations;
    const catOrder = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a]);
    const get = (s, c) => (cells.find((x) => x.sector === s && x.category === c) || {}).n_violations || 0;
    const rowTotal = Object.fromEntries(sectorOrder.map((s) => [s, catOrder.reduce((a, c) => a + get(s, c), 0)]));
    const grid = $('[data-chart="heat"]');
    grid.style.gridTemplateColumns = `minmax(170px, 1.7fr) repeat(${catOrder.length}, minmax(58px, 1fr))`;
    grid.setAttribute("role", "img");
    grid.setAttribute("aria-label", "Violations by sector and obligation category; the table view lists every value.");
    grid.append(el("div"), ...catOrder.map((c) => el("div", { class: "heat-col-label", textContent: c })));
    for (const s of sectorOrder) {
      grid.append(el("div", { class: "heat-row-label", textContent: s }));
      for (const c of catOrder) {
        const n = get(s, c);
        const share = rowTotal[s] ? n / rowTotal[s] : 0;
        const cell = el("div", { class: "heat-cell" + (n ? "" : " zero"), textContent: n ? int.format(n) : "·" });
        if (n) {
          const pct = Math.round(15 + 85 * Math.min(1, share / 0.6));
          cell.style.background = `color-mix(in srgb, var(--series) ${pct}%, var(--track))`;
          cell.style.color = pct > 55 ? "#fff" : "var(--ink)";
          hoverable(cell, [[int.format(n), `${c} violations`], [`${Math.round(100 * share)}%`, `of ${s.toLowerCase()} violations`]],
                    `${s}, ${c}: ${n} violations`);
        }
        grid.append(cell);
      }
    }
    table($('[data-table="heat"]'), [{ key: "sector", label: "Sector" }, ...catOrder.map((c) => ({ key: c, label: c, num: true }))],
      sectorOrder.map((s) => Object.fromEntries([["sector", s], ...catOrder.map((c) => [c, get(s, c)])])));
  } else {
    $("#fig-heat").hidden = true;
  }

  // Columns, value on the cap (shared by the two by-year charts)
  function columns(rows, valueKey, tipFor, labelFor) {
    const max = Math.max(...rows.map((r) => r[valueKey]));
    return el("div", { class: "cols", role: "list" }, ...rows.map((r) => {
      const c = el("div", { class: "col", role: "listitem" },
        el("div", { class: "col-plot" },
          el("span", { class: "col-value", textContent: int.format(r[valueKey]) }),
          el("div", { class: "col-fill", style: r[valueKey] ? `height:${(100 * r[valueKey] / max).toFixed(2)}%`
                                                            : "height:0;min-height:0" })),
        el("div", { class: "col-label", textContent: r.fiscal_year }));
      hoverable(c, tipFor(r), labelFor(r));
      return c;
    }));
  }

  // Penalties by fiscal year
  const years = D["02_by_fiscal_year"].filter((r) => r.fiscal_year !== "(not stated)");
  const notStated = D["02_by_fiscal_year"].find((r) => r.fiscal_year === "(not stated)");
  const cols = columns(years, "n_penalties",
    (r) => [[int.format(r.n_penalties), `penalties imposed in ${r.fiscal_year}`],
            [money.format(r.median_amount_cad), "median penalty"], [money.format(r.total_amount_cad), "total imposed"]],
    (r) => `${r.fiscal_year}: ${r.n_penalties} penalties`);
  $('[data-chart="year"]').replaceChildren(cols, notStated
    ? el("p", { class: "viz-note", textContent: `${notStated.n_penalties} notice states no imposed date and is not shown.` }) : null);
  table($('[data-table="year"]'), [
    { key: "fiscal_year", label: "Fiscal year" }, { key: "n_penalties", label: "Penalties", num: true },
    { key: "median_amount_cad", label: "Median penalty", num: true, fmt: (v) => money.format(v) },
    { key: "total_amount_cad", label: "Total imposed", num: true, fmt: (v) => money.format(v) },
  ], D["02_by_fiscal_year"]);

  // MSB registrations revoked, by fiscal year
  // Fill fiscal years with no revocations with explicit zeros, so the columns stay one year apart.
  const revRaw = D["10_msb_revocations"] || [];
  const rev = [];
  if (revRaw.length) {
    const byFy = Object.fromEntries(revRaw.map((r) => [r.fiscal_year, r]));
    const first = parseInt(revRaw[0].fiscal_year, 10), last = parseInt(revRaw[revRaw.length - 1].fiscal_year, 10);
    for (let y = first; y <= last; y++) {
      const fy = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
      rev.push(byFy[fy] || { fiscal_year: fy, n_revoked: 0, n_foreign_msb: 0 });
    }
  }
  if (rev.length) {
    const status = Object.fromEntries((D["11_msb_registry_status"] || [])
      .filter((r) => r.breakdown === "status").map((r) => [r.value, r.n]));
    $("#rev-context").textContent =
      `FINTRAC's MSB registry lists ${int.format(status.Revoked || 0)} revoked registrations, beside ` +
      `${int.format(status.Registered || 0)} active ones. Counted by the fiscal year of the revocation date; ` +
      `the latest year is still in progress.`;
    $('[data-chart="revocations"]').replaceChildren(columns(rev, "n_revoked",
      (r) => [[int.format(r.n_revoked), `registrations revoked in ${r.fiscal_year}`],
              [int.format(r.n_foreign_msb), "of them foreign MSBs"]],
      (r) => `${r.fiscal_year}: ${r.n_revoked} revoked`));
    table($('[data-table="revocations"]'), [
      { key: "fiscal_year", label: "Fiscal year" }, { key: "n_revoked", label: "Registrations revoked", num: true },
      { key: "n_foreign_msb", label: "Of which foreign MSBs", num: true },
    ], rev);
  } else {
    $("#fig-revocations").hidden = true;
  }

  // Every penalty, one dot each: x = date published, y = amount (log scale),
  // radius = number of violations. Reads the record file site/data/data.js.
  const P = window.PENALTY_DATA;
  const tlBox = $('[data-chart="timeline"]');
  if (P && tlBox) {
    const NS = "http://www.w3.org/2000/svg";
    const svgEl = (tag, attrs = {}) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };
    const pts = P.penalties.filter((p) => p.amount_cad > 0 && p.notice_date);
    const W = 1000, H = 380, m = { l: 64, r: 16, t: 14, b: 32 };
    const t = (p) => Date.parse(p.notice_date);
    const y0 = Math.min(...pts.map((p) => +p.notice_date.slice(0, 4)));
    const y1 = Math.max(...pts.map((p) => +p.notice_date.slice(0, 4))) + 1;
    const tMin = Date.UTC(y0, 0, 1), tMax = Date.UTC(y1, 0, 1);
    const lo = Math.floor(Math.log10(Math.min(...pts.map((p) => p.amount_cad))));
    const hi = Math.ceil(Math.log10(Math.max(...pts.map((p) => p.amount_cad))));
    const X = (ms) => m.l + ((ms - tMin) / (tMax - tMin)) * (W - m.l - m.r);
    const Y = (amt) => H - m.b - ((Math.log10(amt) - lo) / (hi - lo)) * (H - m.t - m.b);
    const svgRoot = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": `${pts.length} penalties by date published and amount; the dataset page lists every one.` });
    const grid = svgEl("g", { class: "grid" }), axis = svgEl("g", { class: "axis" });
    for (let e = lo; e <= hi; e++) {
      grid.append(svgEl("line", { x1: m.l, x2: W - m.r, y1: Y(10 ** e), y2: Y(10 ** e) }));
      const lab = svgEl("text", { x: m.l - 10, y: Y(10 ** e) + 4, "text-anchor": "end" });
      lab.textContent = compact.format(10 ** e);
      axis.append(lab);
    }
    for (let yr = y0; yr <= y1; yr++) {
      const xx = X(Date.UTC(yr, 0, 1));
      grid.append(svgEl("line", { x1: xx, x2: xx, y1: m.t, y2: H - m.b, "stroke-dasharray": "2 4" }));
      if (yr < y1) {
        const lab = svgEl("text", { x: X(Date.UTC(yr, 6, 1)), y: H - 10, "text-anchor": "middle" });
        lab.textContent = String(yr);
        axis.append(lab);
      }
    }
    svgRoot.append(grid, axis);
    const dots = svgEl("g");
    // Draw big dots first so small ones stay on top and can be hovered.
    const sorted = [...pts].sort((a, b) => (b.violation_count || 0) - (a.violation_count || 0));
    const circles = sorted.map((p) => {
      const c = svgEl("circle", { cx: X(t(p)).toFixed(1), cy: Y(p.amount_cad).toFixed(1),
        r: (4 + Math.sqrt(p.violation_count || 1) * 2.4).toFixed(1) });
      if (p.amount_cad > o.threshold_cad) c.classList.add("big");
      c.dataset.sector = p.sector;
      hoverable(c, [[money.format(p.amount_cad), p.expired ? "(expired notice, name withheld)" : p.entity],
                    [p.sector, ""], [p.notice_date, "published"],
                    [String(p.violation_count), p.violation_count === 1 ? "violation" : "violations"]],
                `${p.sector}, ${p.notice_date}: ${money.format(p.amount_cad)}`);
      if (!p.expired) {
        c.style.cursor = "pointer";
        c.addEventListener("click", () => { location.href = `dataset.html?q=${encodeURIComponent(p.entity)}`; });
        c.addEventListener("keydown", (e) => { if (e.key === "Enter") c.dispatchEvent(new Event("click")); });
      }
      dots.append(c);
      return c;
    });
    svgRoot.append(dots);
    tlBox.replaceChildren(svgRoot);
    const sel = $("#tl-sector");
    for (const s of sectors) sel.append(new Option(`${s.sector} (${s.n_penalties})`, s.sector));
    sel.addEventListener("change", () => {
      for (const c of circles) c.classList.toggle("dim", !!sel.value && c.dataset.sector !== sel.value);
    });
  } else if (tlBox) {
    $("#fig-timeline").hidden = true;
  }

  // Outliers
  $("#outlier-rule").textContent =
    `Penalty amounts are very uneven, so the largest are set apart by a fixed rule: an amount far above the typical range ` +
    `(above ${money.format(o.threshold_cad)}, using the interquartile range of the amounts on a logarithmic scale). ` +
    `These ${o.n_outliers} penalties total ${money.format(o.total_outliers)}, ` +
    `${(100 * o.total_outliers / o.total_all).toFixed(1)}% of all money imposed.`;
  const share = (100 * o.total_outliers) / o.total_all;
  const split = el("div", { class: "split-bar", role: "img",
    "aria-label": `${o.n_outliers} penalties: ${money.format(o.total_outliers)}; the other ${o.n_penalties - o.n_outliers}: ${money.format(o.total_without_outliers)}` },
    el("div", { class: "a", style: `width:${share}%`, textContent: `${o.n_outliers} penalties · ${compact.format(o.total_outliers)}` }),
    el("div", { class: "b", style: `width:${100 - share}%` }));
  const leg = el("div", { class: "legend-line" },
    el("span", { style: "--c: var(--highlight)", textContent: `${o.n_outliers} very large penalties: ${share.toFixed(1)}% of the money` }),
    el("span", { textContent: `The other ${o.n_penalties - o.n_outliers}: ${(100 - share).toFixed(1)}%` }));
  $('[data-chart="outliers"]').replaceChildren(split, leg);
  table($('[data-table="outliers"]'), [
    { key: "sector", label: "Sector" }, { key: "year_published", label: "Year published" },
    { key: "amount_cad", label: "Amount", num: true, fmt: (v) => money.format(v) },
  ], o.rows);
})();
