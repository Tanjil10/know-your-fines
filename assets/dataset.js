// Dataset page: filter, sort and expand the records exported by src/export_site.py.
// All text from the notices is inserted with textContent, never as HTML.
(function () {
  "use strict";

  const DATA = window.PENALTY_DATA;
  const $ = (id) => document.getElementById(id);
  const banner = $("status-banner");

  if (!DATA) {
    banner.textContent = "The data file is missing. Run src/export_site.py to create site/data/.";
    return;
  }

  const SECTOR_LABEL = {
    "Money services business": "Money services business",
    "Credit union / caisse populaire": "Credit union / caisse populaire",
  };
  const STATUS_LABEL = {
    paid_closed: "Paid, case closed", paid: "Paid", closed: "Case closed",
    closed_payment_pending: "Case closed; full payment to follow", payment_pending: "Payment to follow",
    under_appeal: "Appealed to the Federal Court", appeal_discontinued: "Appeal discontinued",
    appeal_concluded: "Appeal concluded", not_stated: "Status not stated",
  };
  const REGIME_LABEL = { old: "Older policy (before 26 March 2026)", new: "New framework (Bill C-12)", unclear: "Not stated" };

  const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  const violationsBy = {};
  for (const v of DATA.violations) (violationsBy[v.penalty_id] ||= []).push(v);

  // Search text per penalty: name, trade names and every violation's wording.
  const haystack = {};
  for (const p of DATA.penalties) {
    const parts = [p.entity, p.trade_names, p.sector, p.city];
    for (const v of violationsBy[p.penalty_id] || []) parts.push(v.failure_text, v.category, v.subcategory, v.fintrac_text);
    haystack[p.penalty_id] = window.KYF ? window.KYF.fold(parts.filter(Boolean).join(" ")) : parts.filter(Boolean).join(" ").toLowerCase();
  }

  // ---- status banner -------------------------------------------------------
  const m = DATA.meta;
  // Say exactly who verified the records: never call an AI check "by hand".
  banner.textContent = (m.n_verified === m.n_penalties
    ? `All ${m.n_penalties} records were read by a parser and then verified against FINTRAC's notices ` +
      "(an AI-assisted check, not a manual one). Errors are still possible; every record links to its source."
    : `Preview: ${m.n_verified} of ${m.n_penalties} records have been verified against FINTRAC's notices so far. ` +
      "The rest were read by a parser and may contain errors.") +
    (DATA.violations.some((v) => v.category_is_draft) ? " Obligation categories marked \"draft\" are not final." : "");

  // ---- filter options ------------------------------------------------------
  function fill(select, values, allLabel, label = (x) => x) {
    select.replaceChildren(new Option(allLabel, ""));
    for (const v of values) select.append(new Option(label(v), v));
  }
  const uniq = (arr) => [...new Set(arr.filter(Boolean))];
  fill($("sector"), uniq(DATA.penalties.map((p) => p.sector)).sort(), "All types of business");
  fill($("province"), uniq(DATA.penalties.map((p) => p.province)).sort(), "All provinces");
  fill($("year"), uniq(DATA.penalties.map((p) => p.notice_date.slice(0, 4))).sort().reverse(), "Any year");
  fill($("category"), uniq(DATA.violations.map((v) => v.category)).sort(), "All rules");
  fill($("regime"), uniq(DATA.penalties.map((p) => p.regime)), "All", (r) => REGIME_LABEL[r] || r);

  // ---- filtering and sorting ----------------------------------------------
  // Smart search (assets/ask.js): words like "realtor in Ontario" or "record
  // keeping" become the matching menu filters instead of a text match, and
  // words for a business that isn't covered get an explanation, not a blank page.
  const KYF = window.KYF;
  let parsed = { kind: "empty" };
  function current() {
    const raw = $("q").value.trim();
    parsed = KYF && raw ? KYF.parse(raw) : { kind: raw ? "plain" : "empty" };
    const smart = ["sector", "category", "prov"].includes(parsed.kind) ? parsed.filters : null;
    const q = smart || ["noneYet", "notCovered"].includes(parsed.kind) ? "" : KYF ? KYF.fold(raw) : raw.toLowerCase();
    const blank = ["noneYet", "notCovered"].includes(parsed.kind);
    const f = { sector: $("sector").value, province: $("province").value, year: $("year").value,
                category: $("category").value, regime: $("regime").value };
    if (smart) for (const k of ["sector", "province", "category"]) if (smart[k] && !f[k]) f[k] = smart[k];
    let rows = blank ? [] : DATA.penalties.filter((p) =>
      (!q || haystack[p.penalty_id].includes(q)) &&
      (!f.sector || p.sector === f.sector) &&
      (!f.province || p.province === f.province) &&
      (!f.year || p.notice_date.startsWith(f.year)) &&
      (!f.regime || p.regime === f.regime) &&
      (!f.category || (violationsBy[p.penalty_id] || []).some((v) => v.category === f.category)));
    const [key, dir] = $("sort").value.split("-");
    const sign = dir === "asc" ? 1 : -1;
    rows.sort((a, b) => key === "amount"
      ? sign * ((a.amount_cad || 0) - (b.amount_cad || 0))
      : sign * a.notice_date.localeCompare(b.notice_date) || a.penalty_id.localeCompare(b.penalty_id));
    return rows;
  }

  function median(nums) {
    if (!nums.length) return null;
    const s = [...nums].sort((a, b) => a - b), mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  // ---- rendering -----------------------------------------------------------
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("aria-") || k === "colspan" || k === "href" || k === "rel") node.setAttribute(k, v);
      else node[k] = v;
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }

  function stat(label, value) {
    return el("div", {}, el("strong", { textContent: value }), label);
  }

  function renderSummary(rows) {
    const amounts = rows.map((p) => p.amount_cad).filter((x) => x != null);
    const nViol = rows.reduce((s, p) => s + (violationsBy[p.penalty_id] || []).length, 0);
    const med = median(amounts);
    $("summary").replaceChildren(
      stat("notices", rows.length.toLocaleString("en-CA")),
      stat("violations", nViol.toLocaleString("en-CA")),
      stat("median penalty", med == null ? "n/a" : money.format(med)),
      stat("total imposed", money.format(amounts.reduce((s, x) => s + x, 0))),
    );
  }

  function violationBlock(v) {
    const cat = v.category
      ? el("span", { class: "pill" + (v.category_is_draft ? " draft" : ""),
                     textContent: `${v.category}${v.subcategory ? " · " + v.subcategory : ""}${v.category_is_draft ? " (draft)" : ""}` })
      : el("span", { class: "pill draft", textContent: "Not yet classified" });
    const block = el("div", { class: "violation" },
      el("h4", { textContent: `Violation #${v.violation_number}: ${v.failure_text || ""}` }),
      el("div", { class: "cite", textContent: v.citation_text || "" }),
      el("div", {}, cat, v.severity ? el("span", { class: "pill", textContent: `FINTRAC: ${v.severity}` }) : null));
    if (v.fintrac_text) {
      block.append(el("details", {},
        el("summary", { textContent: "FINTRAC's description" }),
        el("blockquote", { class: "fintrac", textContent: v.fintrac_text })));
    }
    return block;
  }

  function renderAnswer() {
    const box = $("ds-answer");
    const show = KYF && !["empty", "plain", "name", "text"].includes(parsed.kind);
    // ask.js escapes every value from the data before building this HTML
    box.innerHTML = show ? KYF.card(parsed, { onDataset: true, raw: $("q").value.trim() }) : "";
    box.hidden = !show;
    // Say plainly how the words were read, so the list below is never a mystery.
    const f = ["sector", "category", "prov"].includes(parsed.kind) ? parsed.filters : null;
    if (show && f) {
      const bits = [];
      if (f.sector) bits.push(`type of business: ${f.sector}`);
      if (f.category) bits.push(`rule broken: ${f.category}`);
      if (f.province) bits.push(`province: ${KYF.PROV[f.province] || f.province}`);
      box.append(el("p", { class: "read-as", textContent: `We read your words as ${bits.join(", ")}. The list below shows those notices.` }));
    }
  }

  function render() {
    const rows = current();
    renderAnswer();
    renderSummary(rows);
    const tbody = $("rows");
    if (!rows.length) {
      const why = ["noneYet", "notCovered"].includes(parsed.kind) ? "No notices to show: see the note above." : "No notices match these filters.";
      tbody.replaceChildren(el("tr", {}, el("td", { colspan: "8", class: "empty", textContent: why })));
      return;
    }
    const out = [];
    for (const p of rows) {
      const viols = violationsBy[p.penalty_id] || [];
      const detailId = `d-${p.penalty_id}`;
      const toggle = el("button", { type: "button", "aria-expanded": "false", "aria-controls": detailId,
                                    textContent: `${viols.length} ▸` });
      const amount = el("td", { class: "num", textContent: p.amount_cad == null ? "" : money.format(p.amount_cad) });
      if (p.amount_after_appeal_cad != null) {
        amount.append(el("div", { class: "sub", textContent: `after appeal: ${money.format(p.amount_after_appeal_cad)}` }));
      }
      const cats = el("td", {});
      for (const c of (p.categories || "").split(" | ").filter(Boolean)) cats.append(el("span", { class: "pill", textContent: c }));
      const entity = el("td", {},
        el("div", { class: "entity", textContent: p.entity }),
        p.trade_names ? el("div", { class: "sub", textContent: `also operating as ${p.trade_names}` }) : null,
        el("div", { class: "sub", textContent: [p.city, STATUS_LABEL[p.status]].filter(Boolean).join(" · ") }));
      const source = el("td", {}, p.source_url
        ? el("a", { href: p.source_url, rel: "noopener", textContent: "Notice ↗" })
        : el("span", { class: "sub", textContent: "Name and link withheld (over 5 years old or removed by FINTRAC)" }));
      const row = el("tr", {},
        el("td", { class: "date", textContent: p.notice_date }), entity,
        el("td", { textContent: SECTOR_LABEL[p.sector] || p.sector || "Not coded" }),
        el("td", { textContent: p.province || "" }), amount,
        el("td", { class: "num" }, toggle), cats, source);

      const detailCell = el("td", { colspan: "8" });
      if (p.fintrac_text) {
        detailCell.append(el("blockquote", { class: "fintrac", textContent: p.fintrac_text }));
      }
      for (const v of viols) detailCell.append(violationBlock(v));
      const detail = el("tr", { class: "detail", id: detailId, hidden: true }, detailCell);
      toggle.addEventListener("click", () => {
        const open = detail.hidden;
        detail.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = `${viols.length} ${open ? "▾" : "▸"}`;
      });
      out.push(row, detail);
    }
    tbody.replaceChildren(...out);
  }

  for (const id of ["q", "sector", "province", "year", "category", "regime", "sort"]) {
    $(id).addEventListener(id === "q" ? "input" : "change", render);
  }
  $("filters").addEventListener("reset", () => setTimeout(render));
  $("filters").addEventListener("submit", (e) => e.preventDefault());

  // Links from the home page can preset filters, e.g. dataset.html?sector=Bank&province=ON.
  // Only values that exist in a menu are applied; anything else is ignored.
  const params = new URLSearchParams(location.search);
  for (const id of ["sector", "province", "year", "category", "regime", "sort"]) {
    const want = params.get(id);
    if (want && [...$(id).options].some((o) => o.value === want)) $(id).value = want;
  }
  if (params.get("q")) $("q").value = params.get("q").slice(0, 100);
  render();
})();
