// Business self-check ("Check your business"). Fixed rules written from
// FINTRAC's own pages (who must report, the compliance program guide, the
// sector pages and the report guidance), plus counts from our penalty data.
// No AI. Runs only in the visitor's browser: answers are never sent or stored.
// General information, not legal advice. Values from the data go through esc().
(() => {
"use strict";
const P = window.PENALTY_DATA, I = window.INSIGHTS;
if (!P || !I) { document.getElementById("cbody").textContent = "The data file is missing. Run src/export_site.py to create site/data/."; return; }
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const G = "https://fintrac-canafe.canada.ca/guidance-directives/guidance-directives-eng";
const GUIDE4 = "https://fintrac-canafe.canada.ca/guidance-directives/compliance-conformite/Guide4/4-eng";
const LIST = "https://fintrac-canafe.canada.ca/reporting-declaration/info/re-ed-eng";
const PROV = { AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon" };

// ---------- numbers from the data: per type of business, how many penalized
// businesses were fined for each rule (counted once per notice) ----------
const AGG = { sectors: {}, all: { n: P.penalties.length, subs: {} }, nice: {
  "Real estate": "Real estate businesses", "Money services business": "Money services businesses", "Bank": "Banks",
  "Credit union / caisse populaire": "Credit unions and caisses", "Precious metals and stones dealer": "Precious metals dealers",
  "Casino": "Casinos", "Securities dealer": "Securities dealers", "Accountant": "Accountants", "Other": "Other businesses" } };
{
  const med = Object.fromEntries(I["01_by_sector"].map((r) => [r.sector, r.median_amount_cad]));
  const sectorOf = {};
  for (const p of P.penalties) {
    sectorOf[p.penalty_id] = p.sector;
    const s = (AGG.sectors[p.sector] ||= { n: 0, med: med[p.sector], subs: {}, prov: {} });
    s.n++;
    if (p.province) s.prov[p.province] = (s.prov[p.province] || 0) + 1;
  }
  const seen = new Set();
  for (const v of P.violations) for (const key of new Set([v.subcategory, v.category])) {
    if (!key || seen.has(v.penalty_id + "|" + key)) continue;
    seen.add(v.penalty_id + "|" + key);
    const s = AGG.sectors[sectorOf[v.penalty_id]];
    s.subs[key] = (s.subs[key] || 0) + 1;
    AGG.all.subs[key] = (AGG.all.subs[key] || 0) + 1;
  }
}

// What the business does. "why" restates FINTRAC's trigger from its sector page.
const ACTS = [
  { id: "re_agent", g: "Property and lending", t: "Help people buy or sell property, as their real estate agent or broker", type: "Real estate brokers and sales representatives", sector: "Real estate",
    why: "You act as an agent for a buyer or seller of property. FINTRAC says this applies even when no commission is paid; property management alone does not count.", url: "https://fintrac-canafe.canada.ca/re-ed/real-eng" },
  { id: "re_dev", g: "Property and lending", t: "Build and sell new homes or condo units to the public (5 or more in a year), or new commercial buildings", type: "Real estate developers", sector: "Real estate",
    why: "You sell new buildings to the public. FINTRAC counts five or more new houses or condo units in a calendar year, or one or more new commercial or industrial buildings.", url: "https://fintrac-canafe.canada.ca/re-ed/real-eng" },
  { id: "mortgage", g: "Property and lending", t: "Make, arrange or service mortgage loans", type: "Mortgage administrators, brokers and lenders", sector: null,
    why: "You lend, broker or administer loans secured by mortgages.", url: "https://fintrac-canafe.canada.ca/re-ed/mortgage-hypotheque-eng" },
  { id: "msb", g: "Money", t: "For customers: send money, exchange currency, buy or sell crypto, cash cheques, sell money orders, carry cash or valuables in armoured cars, or run a crowdfunding platform or private ATMs", type: "Money services businesses", sector: "Money services business", msb: true,
    why: "Doing any one of these as a business makes you a money services business, and you must register with FINTRAC before you operate.", url: "https://fintrac-canafe.canada.ca/msb-esm/msb-eng" },
  { id: "dpms", g: "Money", t: "Buy or sell gold, silver, gems or jewellery, with any single sale or purchase of $10,000 or more", type: "Dealers in precious metals and stones", sector: "Precious metals and stones dealer",
    why: "FINTRAC says the rules apply once you buy or sell precious metals, stones or jewellery for $10,000 or more in one transaction. Making jewellery, mining, and cutting or polishing stones don't count.", url: "https://fintrac-canafe.canada.ca/re-ed/dpms-eng" },
  { id: "acct", g: "Money", t: "As an accountant, receive or pay money, or buy or sell property or securities, for clients", type: "Accountants", sector: "Accountant",
    why: "You act for a client with their money, property or securities. FINTRAC says audit, review and compilation work doesn't count, and giving advice is not giving instructions.", url: "https://fintrac-canafe.canada.ca/re-ed/accts-eng" },
  { id: "bank", g: "Financial institutions", t: "Bank, trust or loan company", type: "Financial entities", sector: "Bank", why: "Banks, trust and loan companies are on FINTRAC's list.", url: LIST },
  { id: "cu", g: "Financial institutions", t: "Credit union or caisse populaire", type: "Financial entities", sector: "Credit union / caisse populaire", why: "Credit unions and caisses are on FINTRAC's list.", url: LIST },
  { id: "sec", g: "Financial institutions", t: "Securities dealer", type: "Securities dealers", sector: "Securities dealer", why: "Securities dealers are on FINTRAC's list.", url: LIST },
  { id: "casino", g: "Other", t: "Casino", type: "Casinos", sector: "Casino", why: "Casinos are on FINTRAC's list.", url: LIST },
  { id: "life", g: "Other", t: "Life insurance company, broker or agent", type: "Life insurance companies, brokers and agents", sector: null, why: "Life insurance companies, brokers and agents are on FINTRAC's list.", url: LIST },
  { id: "other", g: "Other", t: "Title insurance, factoring, financing or leasing, or a B.C. notary", type: "Other types on FINTRAC's list", sector: null, why: "These types are on FINTRAC's list; several were added in 2025.", url: LIST },
];
const MORE = [
  { id: "staff", t: "Does anyone besides you act for the business, such as employees or agents?", note: "Decides whether you need a written training program. Only a sole proprietor with nobody acting for them is exempt." },
  { id: "corp", t: "Is the business a company (not a sole proprietor)?", note: "Companies must have a senior officer approve their policies and receive the program review." },
  { id: "cash", t: "Do you ever receive $10,000 or more in cash in one go (or within 24 hours)?", note: "Those receipts must be reported to FINTRAC." },
  { id: "crypto", t: "Do you ever receive $10,000 or more in virtual currency in one go?", note: "Those receipts must be reported to FINTRAC." },
];
// The duties to self-assess. sub = the rule label in our data, to count past penalties.
const DUTIES = [
  { id: "reg", only: ["msb"], t: "Registered with FINTRAC as a money services business", sub: "MSB registration",
    start: "Register with FINTRAC before operating. FINTRAC charges no registration fee. Keep your registration details up to date.", url: "https://fintrac-canafe.canada.ca/msb-esm/msb-eng" },
  { id: "officer", t: "A named compliance officer", sub: "Compliance officer",
    start: "Name the person responsible for running your anti-money-laundering program, and write down who it is. A sole proprietor can be their own compliance officer, but naming one alone does not make a program.", url: GUIDE4 },
  { id: "policies", t: "Written policies and procedures, kept up to date", sub: "Policies and procedures",
    start: "Write down how your business meets each obligation (identifying clients, records, reporting, training). Keep it current. A company has a senior officer approve it.", url: GUIDE4 },
  { id: "risk", t: "A written risk assessment", sub: "Risk assessment",
    start: "Write down how your clients, services, the way you deal with clients and your locations could expose you to money laundering or terrorist financing, and what you do about the higher risks.", url: GUIDE4 },
  { id: "training", needs: "staff", t: "A written, ongoing training program for staff", sub: "Training",
    start: "Put in writing an ongoing training program and a training plan for the people who act for you.", url: GUIDE4 },
  { id: "review", t: "A review of your program in the last two years", sub: "Effectiveness review",
    start: "Have the whole program reviewed at least every two years and write down the results. A company reports them in writing to a senior officer within 30 days.", url: GUIDE4 },
  { id: "str", t: "Knowing how to report a suspicious transaction", sub: "Suspicious transactions",
    start: "Learn the warning signs in your line of business and how to report to FINTRAC as soon as practicable. There is no minimum amount.", url: G },
  { id: "lctr", needs: "cash", t: "Reporting cash of $10,000 or more", sub: "Large cash transactions",
    start: "Report every receipt of $10,000 or more in cash, including several smaller amounts within 24 hours that add up to it.", url: G },
  { id: "lvctr", needs: "crypto", t: "Reporting virtual currency of $10,000 or more", sub: "Large virtual currency transactions",
    start: "Report every receipt of $10,000 or more in virtual currency, including amounts within 24 hours that add up to it.", url: G },
  { id: "eft", only: ["bank", "cu", "casino", "msb"], t: "Reporting international transfers of $10,000 or more", sub: "Electronic funds transfers",
    start: "Report each international electronic funds transfer of $10,000 or more that you send or finally receive, within 5 business days, including two or more within 24 hours that add up to it for the same person. Money services businesses have extra rules on which transfers count.", url: "https://fintrac-canafe.canada.ca/guidance-directives/transaction-operation/eft-dt/eft-dt-eng" },
  { id: "cdr", only: ["casino"], t: "Reporting casino payouts of $10,000 or more", sub: "Casino disbursements",
    start: "Report any single disbursement of $10,000 or more, or several within 24 hours that add up to it, within 15 calendar days.", url: "https://fintrac-canafe.canada.ca/guidance-directives/transaction-operation/cdr/casino-eng" },
  { id: "records", t: "Keeping the required records, and being able to produce them", sub: "Record keeping",
    start: "Keep the records your sector's guidance lists (many for at least five years) and be able to hand them over within 30 days of a FINTRAC request.", url: G },
  { id: "id", t: "Verifying clients' identity when the rules require it", sub: "Client identification",
    start: "Learn when you must verify a client's identity, which methods FINTRAC accepts, and keep a record each time.", url: G },
];

const S = { acts: new Set(), more: {}, prov: null, ans: {}, step: 1 };
let shownStep = 1;
const steps = $("#csteps"), body = $("#cbody");
function mark() { [...steps.children].forEach((d, i) => d.className = i + 1 < S.step ? "done" : i + 1 === S.step ? "on" : ""); }
const nav = (back, nextLabel, ok) => `<div class="cnav">${back ? `<button type="button" class="bk" id="cb">&larr; Back</button>` : "<span></span>"}<button type="button" class="act" id="cn" ${ok ? "" : "disabled"}>${nextLabel} <span aria-hidden="true">&rarr;</span></button></div>`;
const covered = () => ACTS.filter((a) => S.acts.has(a.id));
const duties = () => DUTIES.filter((d) => (!d.only || d.only.some((x) => S.acts.has(x))) && (!d.needs || S.more[d.needs] !== "no" || (d.id === "training" && S.more.corp === "yes")));

function render() {
  mark();
  if (S.step === 1) {
    const groups = [...new Set(ACTS.map((a) => a.g))];
    body.innerHTML = `<h3 tabindex="-1">What does your business do?</h3><p class="muted">Tick everything that applies. These rules depend on what you do, not on how big you are or how much you earn.</p>
      ${groups.map((g) => `<fieldset class="acts"><legend>${g}</legend>${ACTS.filter((a) => a.g === g).map((a) => `<label class="opt"><input type="checkbox" value="${a.id}" ${S.acts.has(a.id) ? "checked" : ""}><span>${esc(a.t)}</span></label>`).join("")}</fieldset>`).join("")}
      <label class="opt none"><input type="checkbox" value="none" ${S.acts.size === 0 && S.none ? "checked" : ""}><span><b>None of these.</b> For example a restaurant, shop, contractor, consultant or online store.</span></label>
      ${nav(false, "Next", !!(S.acts.size || S.none))}`;
    body.querySelectorAll(".acts input").forEach((i) => i.onchange = () => { i.checked ? S.acts.add(i.value) : S.acts.delete(i.value); S.none = false; render(); });
    $(".none input", body).onchange = (e) => { S.none = e.target.checked; if (S.none) S.acts.clear(); render(); };
    $("#cn").onclick = () => { S.step = S.none ? 5 : 2; render(); };
  } else if (S.step === 2) {
    body.innerHTML = `<h3 tabindex="-1">A bit more about how you operate</h3><p class="muted">Each answer changes which duties apply. Nothing about money amounts beyond these yes-or-no questions.</p>
      ${MORE.map((m) => `<div class="yn"><div><b>${esc(m.t)}</b><small>${esc(m.note)}</small></div><div class="seg3">${["yes", "no"].map((v) => `<button type="button" data-q="${m.id}" data-v="${v}" aria-pressed="${S.more[m.id] === v}">${v === "yes" ? "Yes" : "No"}</button>`).join("")}</div></div>`).join("")}
      <div class="prov"><b>Where is the business?</b><div class="provsel">${Object.entries(PROV).map(([k, v]) => `<button type="button" class="qchip" data-p="${k}" aria-pressed="${S.prov === k}">${v}</button>`).join("")}</div></div>
      ${nav(true, "Next", !!(MORE.every((m) => S.more[m.id]) && S.prov))}`;
    body.querySelectorAll(".seg3 button").forEach((b) => b.onclick = () => { S.more[b.dataset.q] = b.dataset.v; render(); });
    body.querySelectorAll(".qchip").forEach((b) => b.onclick = () => { S.prov = b.dataset.p; render(); });
    $("#cb").onclick = () => { S.step = 1; render(); }; $("#cn").onclick = () => { S.step = 3; render(); };
  } else if (S.step === 3) {
    const ds = duties();
    body.innerHTML = `<h3 tabindex="-1">Where are you now?</h3><p class="muted">Be honest; only you will see this. "Not sure" counts as something to check.</p>
      ${ds.map((d) => `<div class="yn"><div><b>${esc(d.t)}</b></div><div class="seg3">${[["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]].map(([v, l]) => `<button type="button" data-d="${d.id}" data-v="${v}" aria-pressed="${S.ans[d.id] === v}">${l}</button>`).join("")}</div></div>`).join("")}
      ${nav(true, "See my result", ds.every((d) => S.ans[d.id]))}`;
    body.querySelectorAll(".seg3 button").forEach((b) => b.onclick = () => { S.ans[b.dataset.d] = b.dataset.v; render(); });
    $("#cb").onclick = () => { S.step = 2; render(); }; $("#cn").onclick = () => { S.step = 4; render(); };
  } else if (S.step === 4) result();
  else notCovered();
  // move focus to the new question only when the step changes, so ticking a box keeps focus
  if (S.step !== shownStep) { shownStep = S.step; const h = body.querySelector("h3"); if (h) { h.focus({ preventScroll: true }); body.closest(".flow").scrollIntoView({ block: "start", behavior: "smooth" }); } }
}

function result() {
  const cv = covered();
  const sectors = [...new Set(cv.map((a) => a.sector).filter(Boolean))];
  const stat = (s) => AGG.sectors[s] || { n: 0, med: 0, subs: {}, prov: {} };
  const fined = (sub) => { let n = 0, of = 0; for (const s of sectors) { n += (stat(s).subs[sub] || 0); of += stat(s).n; } if (!sectors.length) { n = AGG.all.subs[sub] || 0; of = AGG.all.n; } return [n, of]; };
  const who = sectors.length ? sectors.map((s) => AGG.nice[s].toLowerCase()).join(" and ") : "all covered businesses";
  const ds = duties().map((d) => ({ ...d, a: S.ans[d.id], f: fined(d.sub) }));
  const gaps = ds.filter((d) => d.a !== "yes").sort((a, b) => b.f[0] / b.f[1] - a.f[0] / a.f[1]);
  const fine = ds.filter((d) => d.a === "yes");
  const inProv = sectors.reduce((a, s) => a + (stat(s).prov[S.prov] || 0), 0);
  body.innerHTML = `<div class="rhead"><div><div class="lab">Your result</div><h3 tabindex="-1">${gaps.length ? `${gaps.length} ${gaps.length === 1 ? "thing" : "things"} to look at` : "No gaps from your answers"}</h3>
      <p class="fine">General information, not legal advice. This check cannot see your records.</p>
      <p>Based on your answers, these rules <b>likely apply</b> to you as:</p><ul class="why">${cv.map((a) => `<li><b>${esc(a.type)}.</b> ${esc(a.why)} <a href="${a.url}" rel="noopener" target="_blank">FINTRAC's page</a></li>`).join("")}</ul></div>
    <div class="sumbox"><div class="lab">Businesses like yours</div>${sectors.length ? `<div class="nums">${sectors.map((s) => `<div><b>${stat(s).n}</b><span>${esc(AGG.nice[s])} penalized</span></div><div><b>${money.format(stat(s).med)}</b><span>median penalty</span></div>`).join("")}</div>
      <p>${inProv} of them in ${esc(PROV[S.prov])}. Penalties were for not following these duties, not for laundering money.</p>` : `<p>No penalty has been published yet against this type of business, so the numbers below are for all ${AGG.all.n} penalized businesses.</p>`}</div></div>
    <h4 class="sec">Start with these, most often fined first</h4>
    <p class="muted small">The counts are among businesses that were penalized. They show what FINTRAC has fined for most often, not your chance of being fined.</p>
    ${gaps.map((d, i) => `<div class="gap"><div class="gn">${String(i + 1).padStart(2, "0")}</div><div><div class="gt"><b>${esc(d.t)}</b><span class="tagk ${d.a === "no" ? "warn" : "grey"}">You said: ${d.a === "no" ? "No" : "Not sure"}</span></div>
      <p class="fx"><b>Where to start:</b> ${esc(d.start)}</p>
      <p class="ev">${d.f[0] ? `<b>${d.f[0]} of ${d.f[1]}</b> penalized ${esc(who)} were fined for this.` : `None of the penalized ${esc(who)} were fined for this yet, but it is still required.`} <a href="${d.url}" rel="noopener" target="_blank">FINTRAC's guidance</a></p></div></div>`).join("") || `<p>You answered yes to everything. FINTRAC still checks that each part is written down, up to date and actually followed.</p>`}
    ${fine.length ? `<h4 class="sec">You said you have these</h4><p class="muted small">${fine.map((d) => esc(d.t)).join(" &middot; ")}. FINTRAC examiners check that each one is written down and actually followed, not only that it exists.</p>` : ""}
    <div class="disc"><b>This is a self-check, not an assessment.</b> It can't see your records, and the duties are simplified. It is general information, not legal advice. For your situation, read FINTRAC's guidance or ask a compliance professional. Your answers stayed in this browser and were not sent or saved.</div>
    <div class="ponly">Printed ${new Date().toISOString().slice(0, 10)} from Know Your Fines (${esc(location.href.split(/[?#]/)[0])}). Independent project. Not affiliated with or endorsed by FINTRAC or the Government of Canada. General information, not legal advice.</div>
    <div class="cnav"><button type="button" class="bk" id="cb">&larr; Change answers</button><button type="button" class="act ghost" id="cprint">Print or save as PDF</button></div>`;
  $("#cb").onclick = () => { S.step = 3; render(); };
  $("#cprint").onclick = () => window.print();
}
function notCovered() {
  [...steps.children].forEach((d) => d.className = "done");
  body.innerHTML = `<div class="tagk warn">Not on FINTRAC's list</div><h3 tabindex="-1">From your answer, these rules probably don't apply</h3>
    <p>The anti-money-laundering rules cover only the types of business on FINTRAC's list. Most restaurants, shops, contractors and consultants are not on it.</p>
    <p><b>Check this first:</b> what counts is what the business does, not what it is called. If any part of it does something from step 1, go back and tick it. For example, a builder who sells five or more new homes a year is a real estate developer, a shop that buys or sells jewellery for $10,000 or more in one sale is a precious metals dealer, and sending money or exchanging currency or crypto for customers makes a business a money services business.</p>
    <p class="fine">General information, not legal advice. <a href="${LIST}" target="_blank" rel="noopener">FINTRAC's own list</a> is the one to trust.</p>
    <div class="cnav"><button type="button" class="bk" id="cb">&larr; Back</button><span></span></div>`;
  $("#cb").onclick = () => { S.step = 1; S.none = false; render(); };
}
render();
})();
