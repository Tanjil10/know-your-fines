// Plain-language search, shared by the home page and the dataset page.
// It turns everyday words ("restaurant", "realtor in Ontario", "crypto",
// "record keeping") into a short answer built from our own data files.
//
// How it works: fixed word lists, written by hand, map words to a type of
// business, a province, a city or a rule. No AI is involved, so the same words
// always give the same answer. Which businesses must follow the rules comes
// from FINTRAC's own list (FINTRAC_LIST below). General information, not
// legal advice.
//
// Safety: every value that comes from the data goes through esc() before it is
// placed in HTML.
(function () {
  "use strict";
  const I = window.INSIGHTS, P = window.PENALTY_DATA;
  if (!I) return;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  const big = (v) => (v >= 1e6 ? "$" + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M" : money.format(v));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const FINTRAC_LIST = "https://fintrac-canafe.canada.ca/reporting-declaration/info/re-ed-eng";

  // Short plain-English summaries of each rule category. Checked against the
  // provisions in data/reference/obligation_categories.csv. Not legal advice.
  const DEFS = {
    "Compliance program": "Every covered business must run an anti-money-laundering program: appoint a compliance officer, write and follow policies, assess its own risks, train staff, review the program every two years, and take extra measures where risk is high.",
    "Reporting": "Send FINTRAC the reports the law requires, on time: suspicious transactions, cash of $10,000 or more, international transfers of $10,000 or more, and similar large virtual-currency and casino transactions.",
    "Record keeping": "Keep the records the law lists, such as client identification and details of large transactions, so they can be produced when FINTRAC asks.",
    "MSB registration": "Money services businesses, such as currency exchanges, money transfer services and virtual-currency dealers, must register with FINTRAC and keep their registration details up to date.",
    "Ministerial directives": "Follow special orders from the Minister of Finance about transactions linked to particular foreign countries or entities.",
    "Providing information to FINTRAC": "Hand over the documents and information that FINTRAC's examiners ask for in a formal notice.",
    "Ongoing monitoring": "Keep watching business relationships over time, so unusual activity or a change in risk is noticed.",
    "Client identification": "Verify who clients are by approved methods, with a written agreement when an agent does the verifying for you.",
    "Politically exposed persons": "Find out whether a client is a politically exposed person, a head of an international organization or a close relative or associate of one, and take the extra steps the law requires.",
  };
  const NICE = {
    "Real estate": "Real estate", "Money services business": "Money services", "Bank": "Banks",
    "Credit union / caisse populaire": "Credit unions and caisses", "Precious metals and stones dealer": "Jewellers and precious metals dealers",
    "Casino": "Casinos", "Securities dealer": "Securities dealers", "Accountant": "Accountants", "Other": "Other businesses",
  };
  const PROV = { AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon" };

  // ---------- numbers, all from site/data ----------
  const top = {};
  for (const r of I["06_category_by_sector"]) (top[r.sector] ||= []).push([r.category, r.n_violations]);
  const SECTORS = I["01_by_sector"].map((r) => ({
    s: r.sector, n: r.n_penalties, v: r.n_violations, med: r.median_amount_cad, max: r.max_amount_cad,
    top: (top[r.sector] || []).sort((a, b) => b[1] - a[1]).slice(0, 3),
  })).sort((a, b) => b.n - a.n);
  const TOTAL = SECTORS.reduce((a, s) => a + s.n, 0);
  const sec = (name) => SECTORS.find((s) => s.s === name);
  const provCount = Object.fromEntries(I["03_by_province"].map((r) => [r.province, r.n_penalties]));
  const catTotals = {};
  for (const r of I["04_by_category"]) catTotals[r.category] = (catTotals[r.category] || 0) + r.n_violations;
  const N_VIOL = Object.values(catTotals).reduce((a, b) => a + b, 0);

  const sp = {}, city = {}, names = [], text = {};
  if (P) {
    const vby = {};
    for (const v of P.violations) (vby[v.penalty_id] ||= []).push(v);
    for (const p of P.penalties) {
      const k = p.sector + "|" + p.province;
      sp[k] = (sp[k] || 0) + 1;
      if (p.city) { const c = p.city + "|" + p.province; city[c] = (city[c] || 0) + 1; }
      names.push([p.penalty_id, fold([p.entity, p.trade_names].filter(Boolean).join(" "))]);
      text[p.penalty_id] = fold((vby[p.penalty_id] || []).map((v) => [v.failure_text, v.fintrac_text].filter(Boolean).join(" ")).join(" "));
    }
  }
  const inSP = (s, p) => sp[s + "|" + p] || 0;

  // ---------- word lists ----------
  const SYN = [
    [/real ?estate|realtor|realty|property|properties|condo|home ?builder|developer|brokerage house/, "Real estate"],
    [/money ?serv|\bmsbs?\b|money transfer|remit|currency exchange|exchange office|forex|crypto|bitcoin|virtual currency|send money|money order|crowdfund/, "Money services business"],
    [/credit union|caisse/, "Credit union / caisse populaire"],
    [/\bbanks?\b|banking/, "Bank"],
    [/jewel|\bgold\b|silver|diamond|precious|bullion|\bgems?\b/, "Precious metals and stones dealer"],
    [/casino|gaming|gambl/, "Casino"],
    [/securit|investment dealer|stock ?broker|wealth manag/, "Securities dealer"],
    [/accountant|accounting|\bcpa\b|bookkeep/, "Accountant"],
  ];
  // On FINTRAC's list, but no penalty published yet. A date is shown only where
  // FINTRAC's list marks the type as newly covered.
  const NONE_YET = [
    [/mortgage/, "Mortgage administrators, brokers and lenders"],
    [/life insurance|insurance (broker|agent)/, "Life insurance companies, brokers and agents"],
    [/title insur/, "Title insurers", "October 1, 2025"],
    [/armou?red car/, "Armoured car businesses"],
    [/cheque cash|check cash|payday/, "Cheque cashers", "July 10, 2025"],
    [/factoring|\bfactors?\b/, "Factors", "July 10, 2025"],
    [/leasing|financing compan/, "Financing or leasing businesses", "July 10, 2025"],
    [/notar/, "Public notaries in British Columbia"],
    [/trust compan|loan compan/, "Trust and loan companies"],
    [/\batms?\b|cash machine|bank machine/, "Private bank machine (ATM) services", "October 1, 2025"],
  ];
  const NOT_COVERED = /restaurant|\bcafe|coffee|bakery|\bbar\b|\bpub\b|grocer|convenience|retail|\bstores?\b|\bshops?\b|boutique|salon|barber|\bspa\b|\bgym|fitness|dentist|clinic|doctor|pharmac|plumb|electrician|contractor|construction|renovat|landlord|rental|trucking|transport|taxi|\buber\b|car dealer|dealership|\bauto|mechanic|lawyer|law firm|hotel|motel|school|daycare|\bfarm|software|tech company|startup|consult|e-?commerce|online business|marketing|agency|charity|church|nonprofit|non-profit|freelanc|cleaning|catering|food truck/;
  const CATS = [
    [/record/, "Record keeping"],
    [/report|suspicious|large cash|\bstrs?\b|\blctrs?\b|\beft\b/, "Reporting"],
    [/compliance|polic(y|ies)|risk assess|training|compliance officer|effectiveness review/, "Compliance program"],
    [/\bkyc\b|know your (client|customer)|identif|\bid\b|verify/, "Client identification"],
    [/\bpeps?\b|politically/, "Politically exposed persons"],
    [/monitor/, "Ongoing monitoring"],
    [/registration|register/, "MSB registration"],
    [/directive/, "Ministerial directives"],
  ];
  const PROV_RE = /\b(in|,)\s*(ab|bc|mb|nb|nl|ns|on|pe|qc|sk|yt|nt|nu)\b/;

  function findProv(q) {
    for (const [k, v] of Object.entries(PROV)) if (q.includes(fold(v))) return k;
    const m = q.match(PROV_RE);
    return m ? m[2].toUpperCase() : null;
  }
  function findCity(q) {
    let best = null;
    for (const [k, n] of Object.entries(city)) {
      const [c, p] = k.split("|");
      if (c.length < 4) continue;
      if (new RegExp("\\b" + fold(c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(q) && (!best || c.length > best.c.length)) best = { c, p, n };
    }
    return best;
  }
  const wholeWord = (q, re) => { const m = q.match(re); if (!m) return q; const w = q.slice(0, m.index + m[0].length).match(/[\w-]*$/)[0] + q.slice(m.index + m[0].length).match(/^[\w-]*/)[0]; return w.trim(); };

  // ---------- understand a query ----------
  // Returns { kind, ... } plus the filters the dataset page should apply.
  function parse(raw) {
    const q = fold(raw).trim();
    if (!q) return { kind: "empty" };
    const prov = findProv(q);
    const nameHits = q.length >= 3 ? names.filter(([, n]) => n.includes(q)).map(([id]) => id) : [];
    let sector = null, synWord = "";
    for (const [re, s] of SYN) { const m = q.match(re); if (m) { sector = s; synWord = m[0]; break; } }
    // "royal bank" is a business name; "bank" is a type of business and "Ontario"
    // a province, even though some business names contain those words.
    const leftover = q.replace(synWord, "").replace(PROV_RE, "").replace(prov ? fold(PROV[prov]) : "", "").replace(/\b(in|the|of|and|a|an)\b/g, "").replace(/[^a-z0-9]/g, "");
    if (nameHits.length && leftover.length >= 3) return { kind: "name", q: raw.trim(), ids: nameHits, filters: { q: raw.trim() } };
    if (sector) return { kind: "sector", sector, prov, also: nameHits.length, filters: { sector, province: prov || "" } };
    for (const [re, label, since] of NONE_YET) if (re.test(q)) return { kind: "noneYet", label, since };
    if (NOT_COVERED.test(q)) return { kind: "notCovered", word: wholeWord(q, NOT_COVERED) };
    for (const [re, c] of CATS) if (re.test(q)) return { kind: "category", category: c, prov, filters: { category: c, province: prov || "" } };
    const c = findCity(q);
    if (c) return { kind: "city", city: c, filters: { q: c.c } };
    if (prov) return { kind: "prov", prov, filters: { province: prov } };
    const textHits = q.length >= 4 ? Object.entries(text).filter(([, t]) => t.includes(q)).map(([id]) => id) : [];
    if (textHits.length) return { kind: "text", q: raw.trim(), n: textHits.length, filters: { q: raw.trim() } };
    return { kind: "none", q: raw.trim() };
  }

  // ---------- answer cards (HTML strings, data escaped) ----------
  const link = (f) => "dataset.html?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const nums = (arr) => `<div class="nums">${arr.map(([v, t]) => `<div><b>${esc(v)}</b><span>${esc(t)}</span></div>`).join("")}</div>`;
  const side = (title, items) => `<div class="side"><div class="lab">${esc(title)}</div>${items}</div>`;
  const ruleItems = (list) => list.map(([c, n]) => `<div class="li"><b>${esc(c)}<i>${plural(n, "violation", "violations")}</i></b><p>${esc(DEFS[c] || "")}</p></div>`).join("");
  const go = (href, label, ghost) => href ? `<a class="act${ghost ? " ghost" : ""}" href="${esc(href)}">${label} <span aria-hidden="true">&rarr;</span></a>` : "";
  const fine = (extra) => `<p class="fine">General information from public penalty notices, not legal advice.${extra || ""}</p>`;
  const coverList = side("Who these rules apply to",
    `<div class="li"><b>Money and banking</b><p>Banks, credit unions and caisses, trust and loan companies, money services and crypto dealers, cheque cashers, private ATM services</p></div>
     <div class="li"><b>Property and lending</b><p>Real estate agents and developers, mortgage brokers and lenders, financing and leasing companies, factors, title insurers</p></div>
     <div class="li"><b>Other</b><p>Casinos, securities dealers, life insurance, jewellers and precious metals dealers, accountants, B.C. notaries, armoured cars</p></div>`);
  const topAll = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 3);

  // opts.onDataset: true on the dataset page, where the list is already below
  function card(r, opts = {}) {
    const here = opts.onDataset;
    switch (r.kind) {
      case "sector": {
        const s = sec(r.sector), nm = NICE[r.sector], pc = r.prov ? inSP(r.sector, r.prov) : null;
        const pline = r.prov ? `<p>In ${esc(PROV[r.prov])}: <b>${pc}</b> of them.${pc ? "" : " None so far, so the numbers are for all of Canada."}</p>` : "";
        const also = r.also ? `<p class="fine">Also: ${plural(r.also, "business has", "businesses have")} these words in its name. <a href="${esc(link({ q: opts.raw || "" }))}">Show ${r.also === 1 ? "it" : "them"}</a>.</p>` : "";
        return `<div class="ans"><div><span class="tagk">Type of business</span><h3>${esc(nm)}${r.prov ? " in " + esc(PROV[r.prov]) : ""}</h3>
          <p><b>${s.n}</b> of the ${TOTAL} penalty notices FINTRAC has published (${Math.round(s.n / TOTAL * 100)}%) went to ${esc(nm.toLowerCase())}.</p>${pline}
          ${nums([[s.n, "notices in Canada"], [big(s.med), "median penalty"], [big(s.max), "largest"]])}
          ${here ? "" : go(link(r.filters), `See ${pc ? "the " + pc : "all " + s.n} cases`)}
          <p class="fine">Typical means the median: half the penalties were smaller, half bigger.</p>${also}</div>
          ${side("What they were fined for most", ruleItems(s.top))}</div>`;
      }
      case "name":
        return `<div class="ans one"><div><span class="tagk">Business name</span><h3>${plural(r.ids.length, "notice names", "notices name")} a business matching &ldquo;${esc(r.q)}&rdquo;</h3>
          <p>Open a row to see each violation, the rule it broke and FINTRAC's own words.</p>${here ? "" : go(link(r.filters), "Show " + (r.ids.length === 1 ? "it" : "them"))}</div></div>`;
      case "noneYet":
        return `<div class="ans"><div><span class="tagk grey">On the list, no penalties yet</span><h3>${esc(r.label)}</h3>
          <p>This type of business must follow the anti-money-laundering rules, but FINTRAC has not published a penalty against one yet.${r.since ? " FINTRAC's list marks it as covered only since " + esc(r.since) + "." : ""}</p>
          <p>The most common problem across every type of business is the <b>compliance program</b>.</p>
          ${go("index.html#rules", "What the rules mean", true)}
          ${fine(` <a href="${FINTRAC_LIST}" rel="noopener">FINTRAC's list of who must follow these rules.</a>`)}</div>
          ${side("Fined most often, all businesses", ruleItems(topAll))}</div>`;
      case "notCovered":
        return `<div class="ans"><div><span class="tagk warn">Not on FINTRAC's list</span><h3>No penalties for a ${esc(r.word)}</h3>
          <p>These rules apply only to certain types of business, such as banks, real estate agents, casinos and money transfer services. A ${esc(r.word)} is not one of them, so there are no penalties to show.</p>
          <p><b>One exception:</b> if the business also sends money, exchanges currency, cashes cheques or deals in crypto for customers, that part may count as a money services business.</p>
          ${go(link({ sector: "Money services business" }), "See money services penalties", true)}
          ${fine(` <a href="${FINTRAC_LIST}" rel="noopener">See FINTRAC's own list of who must follow these rules.</a>`)}</div>
          ${coverList}</div>`;
      case "category": {
        const n = catTotals[r.category] || 0;
        return `<div class="ans"><div><span class="tagk">Rule</span><h3>${esc(r.category)}</h3><p>${esc(DEFS[r.category] || "")}</p>
          ${nums([[n, "violations"], [Math.round(n / N_VIOL * 100) + "%", "of all violations"], [Object.keys(catTotals).length, "rule types in total"]])}
          ${here ? "" : go(link(r.filters), "See every case")}</div>
          ${side("Good to know", `<div class="li"><b>Linked to the law</b><p>Each case shows the exact section FINTRAC cited, in FINTRAC's own words.</p></div>`)}</div>`;
      }
      case "city": {
        const c = r.city, pv = provCount[c.p] || 0, pn = PROV[c.p] || c.p;
        return `<div class="ans"><div><span class="tagk">Place</span><h3>${esc(c.c)}, ${esc(pn)}</h3>
          <p><b>${c.n}</b> penalty ${c.n === 1 ? "notice names a business" : "notices name businesses"} based in ${esc(c.c)}, and ${pv} in all of ${esc(pn)}.</p>
          ${nums([[c.n, "in " + c.c], [pv, "in " + pn], [TOTAL, "in Canada"]])}${here ? "" : go(link(r.filters), `See the ${c.n} cases`)}</div>
          ${side("Narrow it down", `<div class="li"><b>Add a type of business</b><p>Try &ldquo;real estate in ${esc(pn)}&rdquo; to see one type of business in one place.</p></div>`)}</div>`;
      }
      case "prov": {
        const rows = SECTORS.map((s) => [s.s, inSP(s.s, r.prov)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
        return `<div class="ans"><div><span class="tagk">Province</span><h3>${esc(PROV[r.prov])}</h3><p><b>${provCount[r.prov] || 0}</b> of the ${TOTAL} penalty notices name a business in ${esc(PROV[r.prov])}.</p>
          ${here ? "" : go(link(r.filters), "See the cases")}</div>
          ${side("By type of business", rows.map(([s, n]) => `<div class="li"><b>${esc(NICE[s] || s)}<i>${n}</i></b></div>`).join("") || "<p>None yet.</p>")}</div>`;
      }
      case "text":
        return `<div class="ans one"><div><span class="tagk">Words in the notices</span><h3>${plural(r.n, "notice uses", "notices use")} the words &ldquo;${esc(r.q)}&rdquo;</h3>
          <p>We searched the wording of every violation.</p>${here ? "" : go(link(r.filters), "Show " + (r.n === 1 ? "it" : "them"))}</div></div>`;
      case "none":
        return `<div class="ans"><div><span class="tagk grey">No match</span><h3>Nothing for &ldquo;${esc(r.q)}&rdquo;</h3>
          <p>Search understands a business name, a city, a province, a type of business or a rule. If &ldquo;${esc(r.q)}&rdquo; is a business name, FINTRAC has not published a penalty against it.</p>
          ${go("index.html#start", "Answer 2 quick questions instead", true)}</div>
          ${side("Try one of these", `<div class="li"><b>real estate in Ontario</b></div><div class="li"><b>Vancouver</b></div><div class="li"><b>record keeping</b></div>`)}</div>`;
      default:
        return "";
    }
  }

  window.KYF = { esc, fold, big, plural, money, parse, card, DEFS, NICE, PROV, SECTORS, TOTAL, sec, inSP, catTotals, FINTRAC_LIST };
})();
