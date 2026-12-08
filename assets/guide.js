// Home page guides: the "ask in your own words" box, "Start here" (two
// questions, then a short answer) and the six-step "How it works" tour.
// Numbers come from site/data through assets/ask.js. The notice in the tour is
// a made-up example and is labelled as one. HTML strings here are fixed text
// written in this file; values from the data go through KYF.esc().
(function () {
  "use strict";
  const K = window.KYF;
  const $ = (s, r = document) => r.querySelector(s);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- ask box
  const askQ = $("#ask-q"), askOut = $("#ask-out");
  if (K && askQ) {
    const run = (v) => {
      const r = K.parse(v);
      askOut.innerHTML = r.kind === "empty" ? "" : K.card(r, { raw: v });
      askOut.hidden = r.kind === "empty";
    };
    let t;
    askQ.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => run(askQ.value), 160); });
    $("#ask").addEventListener("submit", (e) => { e.preventDefault(); run(askQ.value); });
    document.querySelectorAll("#ask-try button").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#ask-try button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      askQ.value = b.textContent; run(b.textContent);
    }));
  }

  // ---------------------------------------------------------------- start here
  const IC = {
    "Real estate": '<path d="M4 20V10l8-6 8 6v10h-6v-6h-4v6z"/>',
    "Money services business": '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    "Bank": '<path d="M3 9l9-5 9 5M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>',
    "Credit union / caisse populaire": '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 20c0-3 2-5 5-5s5 2 5 5M11 20c0-3 2-5 5-5s5 2 5 5"/>',
    "Precious metals and stones dealer": '<path d="M6 4h12l3 5-9 11L3 9z M3 9h18"/>',
    "Casino": '<rect x="4" y="4" width="16" height="16"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9" cy="15" r="1.3"/>',
    "Securities dealer": '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    "Accountant": '<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M16 11v4"/>',
    "Other": '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
  };
  const ico = (k) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${IC[k] || IC.Other}</svg>`;
  const nums = (arr) => `<div class="nums">${arr.map(([v, t]) => `<div><b>${K.esc(v)}</b><span>${K.esc(t)}</span></div>`).join("")}</div>`;
  const F = { step: 1, sector: null, prov: null };
  const fbody = $("#fbody"), fsteps = $("#fsteps");

  function marks(step) {
    [...fsteps.children].forEach((d, i) => {
      d.className = i + 1 < step ? "done" : i + 1 === step ? "on" : "";
      if (i + 1 === step) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
    });
  }
  function startRender(focus) {
    if (!K || !fbody) return;
    const NICE = K.NICE, PROV = K.PROV;
    if (F.step === 1) {
      marks(1);
      fbody.innerHTML = `<h3 tabindex="-1">What kind of business do you run or work for?</h3><p>Pick the closest one. We'll show you what businesses like yours have been fined for.</p>
        <div class="bts">${K.SECTORS.filter((s) => s.s !== "Other").map((s) => `<button type="button" class="bt" data-s="${K.esc(s.s)}">${ico(s.s)}<span>${K.esc(NICE[s.s] || s.s)}<small>${K.plural(s.n, "notice", "notices")}</small></span></button>`).join("")}
        <button type="button" class="bt alt" data-s="none">${ico("Other")}<span>Something else<small>Is my business covered?</small></span></button></div>`;
      fbody.querySelectorAll(".bt").forEach((t) => t.addEventListener("click", () => { F.sector = t.dataset.s; F.step = F.sector === "none" ? 9 : 2; startRender(true); }));
    } else if (F.step === 2) {
      marks(2);
      const s = K.sec(F.sector);
      fbody.innerHTML = `<h3 tabindex="-1">Where is the business?</h3><p>The number is how many penalties ${K.esc((NICE[F.sector] || F.sector).toLowerCase())} have had there.</p>
        <div class="provsel"><button type="button" class="qchip" data-p="">Anywhere in Canada <b>${s.n}</b></button>${Object.keys(PROV).map((p) => `<button type="button" class="qchip" data-p="${p}">${PROV[p]} <b>${K.inSP(F.sector, p)}</b></button>`).join("")}</div>
        <button type="button" class="bk">&larr; Change type of business</button>`;
      fbody.querySelectorAll(".qchip").forEach((c) => c.addEventListener("click", () => { F.prov = c.dataset.p || null; F.step = 3; startRender(true); }));
      $(".bk", fbody).addEventListener("click", () => { F.step = 1; startRender(true); });
    } else if (F.step === 3) {
      marks(3);
      const s = K.sec(F.sector), nm = NICE[F.sector] || F.sector;
      const pc = F.prov ? K.inSP(F.sector, F.prov) : s.n;
      const where = F.prov ? " in " + PROV[F.prov] : " in Canada";
      const href = "dataset.html?" + new URLSearchParams(F.prov && pc ? { sector: F.sector, province: F.prov } : { sector: F.sector });
      fbody.innerHTML = `<div class="ansgrid"><div class="sumbox"><div class="lab">Your answer</div>
        <h4 tabindex="-1">${K.esc(nm)}${K.esc(where)}: ${K.plural(pc, "penalty notice", "penalty notices")}</h4>
        ${F.prov && !pc ? `<p>None in ${K.esc(PROV[F.prov])} so far. The numbers below are for all of Canada.</p>` : ""}
        <p>Across Canada, the median penalty for ${K.esc(nm.toLowerCase())} is <b>${K.big(s.med)}</b>. These penalties are for not following the rules (a missing program, report or record), not for laundering money.</p>
        ${nums([[s.n, "in Canada"], [K.big(s.med), "median"], [(s.v / s.n).toFixed(1), "rules broken per notice"]])}
        <a class="act" href="${href}">See the ${pc || s.n} cases <span aria-hidden="true">&rarr;</span></a></div>
        <div><div class="lab">The rules businesses like yours break most</div><div class="chk">
        ${s.top.map(([c, n]) => `<div class="li"><div><b>${K.esc(c)}</b> <span class="cnt">${K.plural(n, "violation", "violations")}</span><p>${K.esc(K.DEFS[c] || "")}</p></div></div>`).join("")}</div>
        <p class="fine">General information from public penalty notices, not legal advice.</p><button type="button" class="bk">&larr; Start again</button></div></div>`;
      $(".bk", fbody).addEventListener("click", () => { F.step = 1; F.sector = F.prov = null; startRender(true); });
    } else {
      marks(1);
      fbody.innerHTML = `<h3 tabindex="-1">Is my business covered?</h3><p>The anti-money-laundering rules apply only to the types of business on FINTRAC's list. Find yours below.</p>
        <div class="qsel">
        <div><b>Money and banking</b><p>Banks, credit unions and caisses, trust and loan companies, money services and crypto dealers, cheque cashers, private ATM services</p></div>
        <div><b>Property and lending</b><p>Real estate agents and developers, mortgage brokers and lenders, financing and leasing companies, factors, title insurers</p></div>
        <div><b>Everyone else on the list</b><p>Casinos, securities dealers, life insurance, jewellers and precious metals dealers, accountants, B.C. notaries, armoured cars</p></div></div>
        <p class="gap">Not on the list, like a restaurant, a shop or a contractor? Then these rules most likely don't apply, and there are no penalties to show. One exception: a business that also sends money, exchanges currency or deals in crypto for customers may count as a money services business for that part.</p>
        <p class="fine">General information, not legal advice. <a href="${K.FINTRAC_LIST}" rel="noopener">FINTRAC's own list</a> is the one to trust.</p><button type="button" class="bk">&larr; Back</button>`;
      $(".bk", fbody).addEventListener("click", () => { F.step = 1; startRender(true); });
    }
    if (focus) { const h = fbody.querySelector("[tabindex='-1']"); if (h) h.focus({ preventScroll: true }); }
  }
  startRender(false);

  // ---------------------------------------------------------------- tour
  const scene = $("#scene");
  if (!scene) return;
  const real = K ? K.sec("Real estate") : null;
  const ON = K ? K.inSP("Real estate", "ON") : 0;
  const STEPS = [
    { t: "FINTRAC publishes a notice", s: "Where the data comes from", url: "FINTRAC's website (illustration)",
      cap: "<b>Step 1.</b> FINTRAC, Canada's anti-money-laundering regulator, posts a public notice every time it fines a business. <b>Click the penalty amount.</b>",
      html: `<span class="illus">Made-up example</span><div class="fn"><div class="h">PUBLIC NOTICE &middot; ADMINISTRATIVE MONETARY PENALTY</div><h5>Example Realty Inc.</h5>
        <div class="ln">Toronto, Ontario &middot; Real estate</div><div class="ln">Penalty imposed: <button type="button" class="hot ping" id="h1">$45,000</button></div>
        <div class="vio"><b>Violation 1.</b> Failure to assess and document the risk of a money laundering or terrorist financing offence, contrary to subsection <u>156(1)(c)</u> of the Regulations.</div>
        <div class="vio"><b>Violation 2.</b> Failure to keep a receipt of funds record, contrary to the Regulations.</div></div>
        <div class="ttip" id="t1" role="status">That's the penalty. Every number on this site traces back to a line like this one.</div>`,
      gate: (done) => { $("#h1").onclick = () => { $("#h1").classList.replace("ping", "got"); $("#t1").classList.add("show"); done(); }; } },
    { t: "We keep a copy", s: "So the source never disappears", url: "Know Your Fines: saved copies",
      cap: "<b>Step 2.</b> We save each notice the day we collect it, with a digital fingerprint that shows it hasn't changed since. <b>Click &ldquo;Original&rdquo;.</b>",
      html: `<div class="copies"><div class="fn small"><div class="h">PUBLIC NOTICE</div><h5>Example Realty Inc.</h5><div class="ln">Penalty imposed: $45,000</div></div>
        <div class="arr" aria-hidden="true">&rarr;</div><div class="saved"><div class="lab">Saved copy</div><b>Example Realty Inc.</b><div class="mono">Collected 2026-11-25</div><div class="mono">Fingerprint 3f9a&hellip;c21e</div>
        <p class="sm"><button type="button" class="hot ping" id="h2">Original &nearr;</button> fintrac-canafe.canada.ca</p></div></div>
        <div class="ttip" id="t2" role="status">Every record on the site links to FINTRAC's original page. When a notice is more than five years old, we keep the copy but hide the business's name.</div>`,
      gate: (done) => { $("#h2").onclick = () => { $("#h2").classList.replace("ping", "got"); $("#t2").classList.add("show"); done(); }; } },
    { t: "A script pulls out the facts", s: "No AI in this step", url: "Know Your Fines: reading the notice",
      cap: "<b>Step 3.</b> A small program reads the notice and fills in a record: who, where, how much, and which rules. <b>Press &ldquo;Run the script&rdquo;.</b>",
      html: `<div class="two"><div><div class="fn small"><div class="h">PUBLIC NOTICE</div><h5>Example Realty Inc.</h5><div class="ln">Toronto, Ontario &middot; Real estate</div><div class="ln">Penalty imposed: $45,000</div><div class="vio">Violation 1 &hellip; subsection 156(1)(c)</div><div class="vio">Violation 2 &hellip; receipt of funds record</div></div>
        <button type="button" class="act" id="run3">Run the script</button><div class="noai"><b>No AI here.</b> This is ordinary code following fixed rules, so it gives the same answer every time.</div></div>
        <div class="rec" id="rec">${["Business", "City", "Province", "Sector", "Penalty", "Violations", "Rule cited"].map((k) => `<div class="r"><span>${k}</span><em></em></div>`).join("")}</div></div>`,
      gate: (done) => { $("#run3").onclick = () => { $("#run3").disabled = true; const v = ["Example Realty Inc.", "Toronto", "ON", "Real estate", "$45,000", "2", "PCMLTFR 156(1)(c)"]; const ems = [...document.querySelectorAll("#rec em")];
        v.forEach((x, i) => setTimeout(() => { ems[i].textContent = x; ems[i].classList.add("fresh"); setTimeout(() => ems[i].classList.remove("fresh"), 700); if (i === v.length - 1) done(); }, reduce ? 0 : 240 * (i + 1))); }; } },
    { t: "Each rule gets a plain label", s: "From section numbers to English", url: "Know Your Fines: rule lookup table",
      cap: "<b>Step 4.</b> Notices cite the law by section number. Our lookup table puts every section into one of nine plain categories. <b>Click the section number.</b>",
      html: `<div class="trans"><button type="button" class="citeb ping" id="h4">PCMLTFR 156(1)(c)</button><div class="arr" aria-hidden="true">&rarr;</div>
        <div class="plain" id="p4"><b>COMPLIANCE PROGRAM &rsaquo; RISK ASSESSMENT</b><p>The business didn't work out and write down how it could be used for money laundering, which every covered business must do.</p></div></div>
        <div class="lookup" id="lk">${[["PCMLTFR 156(1)(b)", "Compliance program › Policies and procedures"], ["PCMLTFR 156(1)(c)", "Compliance program › Risk assessment"], ["PCMLTFA 7", "Reporting › Suspicious transactions"], ["PCMLTFR 7(1)(a)", "Reporting › Large cash transactions"], ["PCMLTF-RR 4(a)", "MSB registration"]].map(([a, b]) => `<div><span>${a}</span><em>${b}</em></div>`).join("")}</div>
        <p class="fine">Part of our real lookup table. Every section FINTRAC has cited is in it, and the Methods page explains each mapping.</p>`,
      gate: (done) => { $("#h4").onclick = () => { $("#h4").classList.remove("ping"); $("#p4").classList.add("on"); document.querySelectorAll("#lk div")[1].classList.add("hit"); done(); }; } },
    { t: "We check our work", s: "This is where AI is used", url: "Know Your Fines: checks",
      cap: "<b>Step 5.</b> Every record has been checked three ways. <b>Press &ldquo;Run the checks&rdquo;.</b>",
      html: `<div class="checks">${[["Numbers line up", "Each notice's stated number of violations matches what we found, and amounts and dates agree across pages.", "SCRIPT"],
        ["A second program re-reads every page", "Separate rules, compared field by field: 1,484 comparisons, with every disagreement listed.", "SCRIPT"],
        ["An AI assistant compares each record with its saved notice", "Claude read all 93 records beside their saved pages. 3 needed a fix, and each fix is logged.", "AI"]].map(([b, p, w]) => `<div class="ck"><div class="box" aria-hidden="true">&check;</div><div><b>${b}</b><p>${p}</p></div><span class="who${w === "AI" ? " ai" : ""}">${w}</span></div>`).join("")}</div>
        <button type="button" class="act" id="run5">Run the checks</button>
        <div class="honest"><b>Where AI fits:</b> as a second pair of eyes. It doesn't collect the notices or pull the facts out of them; it checks the script's work against the saved page.</div>`,
      gate: (done) => { $("#run5").onclick = () => { $("#run5").disabled = true; [...document.querySelectorAll(".ck")].forEach((c, i, a) => setTimeout(() => { c.classList.add("on"); if (i === a.length - 1) done(); }, reduce ? 0 : 450 * (i + 1))); }; } },
    { t: "You get the answer", s: "The short answer first", url: "Know Your Fines",
      cap: "<b>Step 6.</b> Ask in your own words. You get the short answer first, then every case behind it, each linked to FINTRAC's original. <b>Now try it yourself.</b>",
      html: `<div class="mini"><div class="sin"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="typed" id="ty"></span><b class="go">Search</b></div>
        <div id="mres" class="mres"></div></div>
        <div class="row-acts"><a class="act" href="#top">Try the search <span aria-hidden="true">&uarr;</span></a><a class="act ghost" href="#start">Answer 2 questions <span aria-hidden="true">&uarr;</span></a></div>`,
      gate: (done) => { const txt = "real estate in Ontario"; let i = 0;
        const fin = () => { $("#ty").textContent = txt;
          $("#mres").innerHTML = real ? `<span class="tagk">Type of business</span><h3>Real estate in Ontario</h3><p class="sm"><b>${ON}</b> penalty notices in Ontario, ${real.n} across Canada. Typical penalty ${K.big(real.med)}. Fined most for: ${real.top.map((x) => K.esc(x[0].toLowerCase())).join(", ")}.</p>` : "";
          $("#mres").classList.add("show"); done(); };
        if (reduce) return fin();
        const t = setInterval(() => { $("#ty").textContent = txt.slice(0, ++i); if (i >= txt.length) { clearInterval(t); fin(); } }, 55); } },
  ];
  let cur = 0;
  const seen = new Set(), list = $("#tlist");
  const btns = STEPS.map((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<i>0${i + 1}</i><b>${s.t}<small>${s.s}</small></b>`;
    b.addEventListener("click", () => go(i));
    list.insertBefore(b, list.lastElementChild);
    return b;
  });
  function go(i) {
    cur = i; const s = STEPS[i];
    btns.forEach((b, k) => { b.classList.toggle("on", k === i); b.classList.toggle("seen", seen.has(k)); if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    $("#turl").textContent = s.url; scene.innerHTML = s.html; $("#tcap").innerHTML = s.cap;
    $("#tcount").textContent = `Step ${i + 1} of ${STEPS.length}`; $("#tfill").style.width = ((i + 1) / STEPS.length * 100) + "%";
    const nx = $("#tnext"); nx.textContent = i === STEPS.length - 1 ? "Start over" : "Next"; nx.classList.toggle("wait", !seen.has(i));
    $("#tback").style.visibility = i ? "visible" : "hidden";
    s.gate(() => { seen.add(i); nx.classList.remove("wait"); btns[i].classList.add("seen"); });
  }
  $("#tnext").addEventListener("click", () => go(cur === STEPS.length - 1 ? 0 : cur + 1));
  $("#tback").addEventListener("click", () => go(Math.max(0, cur - 1)));
  go(0);
})();
