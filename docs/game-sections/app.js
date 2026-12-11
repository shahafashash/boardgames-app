// PROTOTYPE: throwaway wiring for the layout prototype of a Game's Ask, Rules and About.
// Not production code: no persistence, no server; every control changes in-memory state only.
(() => {
  const { game, rules, outline, threads, olderCount } = window.DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ── Icons: one 1.8px stroke on a 24px grid ─────────────────────
  const P = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    send: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5v.1"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    redo: '<path d="M19 8v5h-5"/><path d="M19 13a7 7 0 1 1-2-7"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
    merge: '<path d="M7 4v5a5 5 0 0 0 5 5h0a5 5 0 0 1 5 5v1M17 4v5a5 5 0 0 1-5 5"/>',
    split: '<path d="M12 4v7M12 11l-6 6v3M12 11l6 6v3"/>',
    home: '<path d="M4 11l8-6.5 8 6.5v9H4z"/><path d="M10 20v-5h4v5"/>',
    library: '<rect x="4" y="4" width="6" height="16" rx="1.5"/><rect x="14" y="4" width="6" height="16" rx="1.5"/>',
    wheel: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l7 4.5M12 12l-7 4.5"/>',
    ask: '<path d="M5 5h14v10H10l-5 4z"/><path d="M10 9.5a2 2 0 1 1 2.6 1.9c-.4.1-.6.5-.6.9"/>',
    rules: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M9 8h6M9 11.5h4"/>',
    about: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
    sketch: '<path d="M4 18c3-6 6-9 9-9 2 0 2 3 0 5s-1 4 2 4h5"/>',
    play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
    user: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5"/>',
  };
  const I = (n, cls = "") => `<svg class="i ${cls}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const Ism = (n) => I(n).replace('width="24" height="24"', 'width="18" height="18"');

  // ── State (in the URL hash, so every screen is linkable) ───────
  const SCREENS = [
    { id: "ask", label: "Ask · the ledger", set: {} },
    { id: "ask-typing", label: "Ask · typing filters the ledger", set: { query: "tie" } },
    { id: "ask-stream", label: "Ask · an answer dealing in", set: { ask: "stream" } },
    { id: "ask-queue", label: "Ask · waiting behind others", set: { ask: "queue" } },
    { id: "thread", label: "Thread · answer and follow-up", set: { ask: "thread", thread: 1, rules: "rule", rule: "2.5" } },
    { id: "thread-states", label: "Thread · every answer state", set: { ask: "states", rules: "rule", rule: "3.3.1" } },
    { id: "ask-none", label: "Ask · no Rulebook yet", set: { rulebook: "none", rules: "import" } },
    { id: "rules", label: "Rules · search and outline", set: { section: "rules" } },
    { id: "rules-search", label: "Rules · search results", set: { section: "rules", rules: "search", search: "ambush" } },
    { id: "rule", label: "Rules · a Rule and its page", set: { section: "rules", rules: "rule", rule: "2.5" } },
    { id: "import", label: "Rules · attach the Rulebook", set: { section: "rules", rulebook: "none", rules: "import" } },
    { id: "importing", label: "Rules · importing", set: { section: "rules", rulebook: "importing", rules: "importing" } },
    { id: "review", label: "Rules · review the outline", set: { section: "rules", rulebook: "review", rules: "review", reviewRule: null } },
    { id: "review-rule", label: "Rules · review one Rule", set: { section: "rules", rulebook: "review", rules: "review", reviewRule: "2.5" } },
    { id: "about", label: "About", set: { section: "about" } },
    { id: "about-remove", label: "About · Remove, confirmed", set: { section: "about", dialog: "remove" } },
  ];
  const BASE = { section: "ask", ask: "ledger", rules: "outline", rulebook: "accepted", thread: 1, rule: "2.5", query: "", search: "", reviewRule: "2.5", dialog: null, from: null, open: { 2: true, 3: true } };
  let S = { ...BASE, screen: "ask" };
  let theme = "system", deck = false;
  const wideMQ = matchMedia("(min-width:900px)");
  const isWide = () => wideMQ.matches;

  function go(id, push = true) {
    const sc = SCREENS.find((s) => s.id === id) || SCREENS[0];
    S = { ...BASE, open: { ...BASE.open }, ...sc.set, screen: sc.id };
    if (push) writeHash();
    render(true);
  }
  function writeHash() {
    const h = new URLSearchParams({ s: S.screen, theme, thread: deck ? "deck" : "scroll" });
    if (document.documentElement.classList.contains("cap")) h.set("cap", "1");
    history.replaceState(null, "", "#" + h);
  }
  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("cap")) document.documentElement.classList.add("cap");
    theme = ["light", "dark"].includes(h.get("theme")) ? h.get("theme") : "system";
    deck = h.get("thread") === "deck";
    applyTheme();
    go(h.get("s") || "ask", false);
  }
  function applyTheme() {
    const t = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
    document.documentElement.dataset.theme = t;
  }
  const set = (patch) => { S = { ...S, ...patch }; render(); };

  // ── Pieces ─────────────────────────────────────────────────────
  const mono = (cls = "") => `<span class="mono ${cls}" style="--h:${game.hue}" aria-hidden="true">${game.mono}</span>`;
  const pageChip = (no, extra = "", inBand = false) => {
    const r = rules[no];
    const on = !inBand && isWide() && ["rule"].includes(S.rules) && S.rule === no && S.rulebook === "accepted";
    return `<button class="pagechip num" data-act="cite" data-rule="${no}" aria-pressed="${on}" aria-label="Open ${no} ${esc(r.title)}, page ${r.page}"${extra}>${Ism("book")}p.&nbsp;${r.page}</button>`;
  };
  const pageTag = (n) => `<span class="pagetag num">p.&nbsp;${n}</span>`;
  const firstSentence = (t) => (t.match(/^.*?[.)](\s|$)/) || [t])[0].trim();
  const inPlay = () => `<div class="inplay"><span>Asking with</span><button class="toggle" aria-pressed="true" data-act="noop">${Ism("check")}Riverfolk</button><button class="toggle" aria-pressed="false" data-act="noop" title="Underworld’s Rulebook is still in review" disabled>Underworld</button></div>`;
  const allQs = () => threads.flatMap((t) => t.questions.map((q) => ({ ...q, thread: t })));

  function verdictTile(q) {
    if (q.flag) return `<span class="vtile flag" aria-label="Flagged">${I("flag")}</span>`;
    return `<span class="vtile${q.long ? " long" : ""}">${esc(q.verdict)}</span>`;
  }
  function highlight(text, words) {
    let out = esc(text);
    for (const w of words) out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>");
    return out;
  }

  // The ledger: one row per Thread, its verdict leading
  function ledgerRow(t, words = []) {
    const first = t.questions[0], last = t.questions.at(-1);
    const n = t.questions.length - 1;
    const cur = S.ask === "thread" && S.thread === t.id;
    const meta = [
      `${esc(first.member)} · ${t.when}`,
      n ? `${n} follow-up${n > 1 ? "s" : ""}` : "",
      first.expansions.length ? `with ${first.expansions.join(", ")}` : "",
      first.outOfDate ? `<span class="warn">${I("clock")}May be out of date</span>` : "",
      first.flag ? `<span class="warn" style="--ask-mark:var(--danger-mark)">${I("flag")}Flagged by ${esc(first.flag.member)}</span>` : "",
    ].filter(Boolean).join('<span aria-hidden="true">·</span>');
    return `<li${cur && isWide() ? ' class="is-open"' : ""}>${cur && isWide() ? threadInLedger(t) : `
      <button class="vrow" data-act="thread" data-id="${t.id}" aria-current="${cur}">
        ${verdictTile(last)}
        <span class="t">${highlight(first.question, words)}</span>
        <span class="m">${meta}</span>
        <span class="pg">${pageTag(rules[first.cited[0]].page)}</span>
      </button>`}</li>`;
  }
  function threadInLedger(t) {
    const first = t.questions[0];
    return `<div class="ledger-open">
      <button class="card tucked s-ask row-tuck" data-act="ledger" aria-label="Close this Thread"><div class="band thin"></div><p><b>${esc(first.member)}:</b> ${esc(first.question)}</p><p>${t.questions.length} Question${t.questions.length > 1 ? "s" : ""} · ${t.when} · tap to close</p></button>
      <div class="dealt-in">${threadBody(t)}</div>
      <div class="thread-tools" style="margin-top:var(--s-3)"><button class="btn btn-quiet" data-act="ledger">${I("chev")}Close</button><span style="font-size:13px;color:var(--on-table-muted)">Follow up in the dock above</span></div></div>`;
  }

  function ledger() {
    const words = S.query.trim().toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const list = words.length ? threads.filter((t) => t.questions.some((q) => words.every((w) => (q.question + " " + q.answer + " " + q.verdict).toLowerCase().includes(w)))) : threads;
    const head = words.length
      ? `<div class="ledger-head"><h2>Asked before</h2><span class="m">${list.length} match${list.length === 1 ? "" : "es"} for “${esc(S.query.trim())}”</span></div>`
      : `<div class="ledger-head"><h2>Asked before</h2><span class="m num">${threads.length + olderCount} answered · newest first</span></div>`;
    const rows = list.map((t) => ledgerRow(t, words)).join("");
    const tail = words.length
      ? list.length
        ? `<p class="filtered-note">Not the same Question? <b>Ask it</b>: a new answer takes about 30 seconds.</p>`
        : `<div class="empty" style="margin-top:var(--s-2)"><h3>Nobody has asked this yet</h3><p>Send it and the answer lands here for everyone, in about 30 seconds.</p></div>`
      : `<div class="ledger-more"><button class="btn btn-secondary" data-act="noop">Show ${olderCount} older</button></div>`;
    return `${head}<ul class="ledger" aria-label="Asked before">${rows}</ul>${tail}`;
  }

  function dock(placeholder, value = "") {
    const filled = value.trim().length > 0;
    return `<form class="dock s-ask" data-form="ask" role="search">
      <label class="vh" for="q">${placeholder}</label>
      <input id="q" name="q" autocomplete="off" placeholder="${placeholder}" value="${esc(value)}">
      ${filled ? `<button type="button" class="clear" data-act="clear" aria-label="Clear">${Ism("close")}</button>` : ""}
      <button class="send" type="submit" aria-label="Ask" ${filled ? "" : "disabled"}>${I("send")}</button>
    </form>`;
  }

  // An exchange: the Answer card, with its states
  function answerCard(q, { dealt = false, follow = false } = {}) {
    const refs = q.cited.map((no, i) => {
      const r = rules[no];
      const quote = i === 0 && q.quote ? q.quote : firstSentence(r.text.at(-1));
      return `<div class="ref"><span class="refno">${i + 1}</span><p class="quote">${esc(quote)}</p>
        <div class="cite"><span class="path"><b>${no}</b> ${esc(r.title)} · Law of Root</span>${pageChip(no)}</div></div>`;
    }).join("");
    const banners = [
      q.flag ? `<div class="banner s-danger" role="status">${I("flag")}<div><b>Flagged as wrong</b> by ${esc(q.flag.member)}: ${esc(q.flag.note)} Check the Rule before relying on it.</div></div>` : "",
      q.outOfDate ? `<div class="banner s-ask" role="status">${I("clock")}<div><b>May be out of date.</b> ${esc(q.outOfDate.rule)} ${q.outOfDate.change} ${q.outOfDate.when}.</div><span class="act"><button class="btn btn-secondary" data-act="noop">${Ism("redo")}Re-ask</button></span></div>` : "",
    ].join("");
    return `${banners ? `<div class="stack" style="gap:var(--s-2)">${banners}</div>` : ""}
    <article class="card s-ask${dealt ? " is-dealt" : ""}" aria-label="Answer to ${esc(q.member)}’s Question">
      <div class="band"><span><span class="kind">Answer ·</span><span class="verdict${q.long ? " sm" : ""}">${esc(q.verdict)}</span></span><span class="aside">${follow ? "Follow-up" : ""}</span></div>
      <div class="body">
        <p class="q"><span class="av sm" aria-hidden="true">${q.av}</span><span><b>${esc(q.member)}</b> ${esc(q.question)}${q.expansions.length ? `<span class="with">with ${q.expansions.join(", ")}</span>` : ""}</span></p>
        <p class="why">${esc(q.answer)}</p>
        ${q.askBack ? `<p class="askback">${Ism("ask")}<span><b>Question back:</b> ${esc(q.askBack)}</span></p>` : ""}
        ${q.cited.length ? `<h3 class="sub">${q.answerable ? "From the Rules" : "Closest Rules"}</h3>${refs}` : ""}
        ${q.suggestion ? `<div class="notfrom"><h3>${Ism("alert")}Not from the Rulebook</h3><p>${esc(q.suggestion)}</p></div>` : ""}
      </div>
      <div class="foot"><span class="src">${esc(q.member)} · ${q.thread ? q.thread.when : "just now"}</span><button class="btn btn-quiet danger" data-act="noop">${Ism("flag")}${q.flag ? "Unflag" : "Flag as wrong"}</button></div>
    </article>
    ${q.sketch ? sketchCard() : ""}`;
  }

  function sketchCard() {
    return `<article class="card s-rules sketch">
      <div class="band"><span><span class="kind">Sketch ·</span><span class="title">A tie in the fox clearing</span></span></div>
      <div style="padding-top:var(--s-4)"><div class="canvas" style="aspect-ratio:16/9">
        <svg viewBox="0 0 400 225" role="img" aria-label="Fox clearing: three Marquise pieces and three Eyrie pieces, a wood token that does not count, so no one rules" style="font-family:var(--font-draw)">
          <path d="M200 30c70-3 120 28 118 80s-50 86-120 84S80 160 82 108 128 33 200 30z" fill="#E8F4F2" stroke="#1C7D75" stroke-width="2.6" stroke-linecap="round"/>
          <text x="200" y="58" text-anchor="middle" font-size="15" fill="#16203A">fox clearing</text>
          <g stroke="#B4372D" stroke-width="2.4" fill="#F6D7D3">
            <rect x="122" y="84" width="22" height="22" rx="3"/><rect x="150" y="96" width="22" height="22" rx="3"/><path d="M128 132h34l-4 26h-26z"/>
          </g>
          <text x="148" y="180" text-anchor="middle" font-size="13" fill="#16203A">Marquise 3</text>
          <g stroke="#4469CF" stroke-width="2.4" fill="#DCE3F6">
            <circle cx="250" cy="96" r="11"/><circle cx="276" cy="108" r="11"/><path d="M244 130l18-12 18 12v24h-36z"/>
          </g>
          <text x="262" y="180" text-anchor="middle" font-size="13" fill="#16203A">Eyrie 3</text>
          <path d="M196 120l9 7-9 7-9-7z" fill="#FBE9CC" stroke="#9F6209" stroke-width="2.2"/>
          <path d="M210 118c24-24 66-30 92-26" fill="none" stroke="#7A84A0" stroke-width="1.8" stroke-dasharray="5 5"/>
          <text x="306" y="84" font-size="12" fill="#4A5677">wood: doesn’t count</text>
          <text x="200" y="212" text-anchor="middle" font-size="16" font-weight="700" fill="#1C7D75">3 = 3 → no one rules</text>
        </svg>
        <div class="tools"><button class="btn btn-icon" data-act="noop" aria-label="Expand Sketch">${Ism("expand")}</button></div>
      </div></div>
      <p class="cap">Warriors and buildings count toward rule; tokens don’t.</p>
      <div class="foot"><span class="src">Drawn from 2.5 Rule</span><span></span></div>
    </article>`;
  }

  function streamCard() {
    return `<article class="card s-ask stream is-dealt" aria-live="polite" aria-label="Answer, in progress">
      <div class="band"><span><span class="kind">Answer ·</span><span class="verdict">Reading<span class="wait" aria-hidden="true"><i></i><i></i><i></i></span></span></span><span class="aside elapsed-band num" data-elapsed>0:14</span></div>
      <div class="body">
        <p class="q"><span class="av sm" aria-hidden="true">MA</span><span><b>Maya</b> Does the Vagabond count toward ruling a clearing?<span class="with">with Riverfolk</span></span></p>
        <ol class="steps">
          <li class="done">${Ism("check")}Searched the Rules: 6 found</li>
          <li class="now">${Ism("book")}Reading 2.5 Rule and 9.2.2 Lone Wanderer</li>
          <li>${Ism("pencil")}Writing the answer</li>
        </ol>
        <div class="ref"><span class="refno">1</span><p class="quote streamtext" data-stream>Tokens and pawns do not contribute to rule.</p></div>
      </div>
      <div class="foot"><span class="src">Answers take about 30 seconds</span><span></span></div>
    </article>`;
  }

  function queueCard() {
    return `<article class="card s-ask is-dealt" aria-label="Answer, waiting">
      <div class="band skelband" style="color:var(--ink)"><span><span class="kind">Answer ·</span><span class="title">Waiting, 1 ahead</span></span><span class="aside num">0:41</span></div>
      <div class="body">
        <p class="q"><span class="av sm" aria-hidden="true">MA</span><span><b>Maya</b> Does the Vagabond count toward ruling a clearing?</span></p>
        <p class="why" style="font-size:15px">The model is answering Omer’s Question about Wingspan first. Yours starts right after.</p>
        <div class="stack" style="margin-top:var(--s-4);gap:10px"><div class="skel" style="width:92%"></div><div class="skel" style="width:78%"></div><div class="skel" style="width:54%"></div></div>
      </div>
      <div class="foot"><span class="src">You can keep playing; it lands here for everyone</span><span></span></div>
    </article>`;
  }

  function errorCard() {
    return `<article class="card s-danger">
      <div class="band"><span><span class="kind">Answer ·</span><span class="title">Didn’t finish</span></span></div>
      <div class="body"><p class="q"><span class="av sm" aria-hidden="true">LI</span><span><b>Lior</b> Can the Vagabond refresh items during Evening?</span></p>
        <p class="why" style="font-size:16px">The model stopped after 2 minutes without an answer. Your Question is kept; asking again usually works.</p></div>
      <div class="foot"><span class="src">2 min ago</span><button class="btn btn-secondary" data-act="noop">${Ism("redo")}Ask again</button></div>
    </article>`;
  }

  function threadBody(t) {
    const qs = t.questions.map((q) => ({ ...q, thread: t }));
    if (deck && qs.length > 1) {
      const earlier = qs.slice(0, -1), last = qs.at(-1);
      return `<div class="deck"><p class="deck-count">${qs.length} Questions · the latest on top</p>
        ${earlier.map((q) => `<button class="card tucked s-ask" data-act="noop" aria-label="Earlier: ${esc(q.question)}"><div class="band thin"></div><p><b>${esc(q.member)}:</b> ${esc(q.question)}</p><p><b>${esc(q.verdict)}</b> ${esc(q.answer)}</p></button>`).join("")}
        <div>${answerCard(last, { follow: true })}</div></div>`;
    }
    return `<div class="thread">${qs.map((q, i) => answerCard(q, { follow: i > 0 })).join("")}</div>`;
  }

  function statesBody() {
    const byId = (id) => allQs().find((q) => q.id === id);
    const ab = { id: 91, member: "Dana", av: "DA", question: "Can I move after I battle?", verdict: "Depends", long: true, expansions: [], askBack: "Which faction are you playing? The Vagabond and the Eyrie move by their own Rules.", suggestion: "", answerable: true, flag: null, outOfDate: null, quote: "", answer: "Usually yes: battling and moving are separate actions, and most factions may take them in any order during Daylight.", cited: ["4.3.1"], thread: { when: "just now" } };
    const cap = (t) => `<p style="font-size:13px;font-weight:600;color:var(--on-table-muted);margin:0 0 -8px 2px">${t}</p>`;
    return `<div class="thread">
      ${cap("May be out of date, with Re-ask")}${answerCard(byId(41))}
      ${cap("Not covered: Closest Rules and Not from the Rulebook")}${answerCard(byId(71))}
      ${cap("A Question back")}${answerCard(ab)}
      ${cap("Flagged as wrong")}${answerCard(byId(81))}
      ${cap("Didn’t finish")}${errorCard()}
    </div>`;
  }

  // ── Ask section ────────────────────────────────────────────────
  function noRulebook() {
    const st = S.rulebook;
    const msg = st === "review"
      ? ["Rulebook in review", "Ask turns on once someone checks the outline and accepts it in Rules."]
      : st === "importing"
        ? ["Reading the Rulebook", "Ask turns on once the import finishes and the outline is accepted."]
        : ["No Rulebook yet", "Attach Root’s Rulebook in Rules. Once its outline is accepted, the group can ask about any Rule."];
    return `<div class="empty"><div class="slot" aria-hidden="true"><i></i><i></i><i></i></div><h3>${msg[0]}</h3><p>${msg[1]}</p>
      <div class="act s-rules"><button class="btn btn-primary" data-act="to-rules">${I("rules")}${st === "none" ? "Attach the Rulebook" : "Open Rules"}</button></div></div>`;
  }

  function askBody() {
    if (S.rulebook !== "accepted") return `<div class="body-pad">${noRulebook()}</div>`;
    const wide = isWide();
    if (S.ask === "ledger" || (wide && S.ask === "thread")) {
      return wide
        ? `<div class="dockwrap top">${dock("Ask about Root…", S.query)}<div style="display:flex;justify-content:space-between;align-items:center;gap:var(--s-3);margin-top:var(--s-2)">${inPlay().replace('class="inplay"', 'class="inplay" style="margin:0;flex-wrap:nowrap"')}</div></div><div class="scroll"><div class="body-pad">${ledger()}</div></div>`
        : `<div class="scroll"><div class="body-pad">${ledger()}</div></div><div class="dockwrap">${inPlay()}${dock("Ask about Root…", S.query)}</div>`;
    }
    let inner = "", placeholder = "Ask a follow-up…";
    if (S.ask === "thread") inner = threadBody(threads.find((t) => t.id === S.thread));
    if (S.ask === "states") { inner = statesBody(); }
    if (S.ask === "stream") inner = `<div class="thread">${streamCard()}</div><p class="queue">${Ism("clock")}<span>Nobody else is waiting.</span></p>`;
    if (S.ask === "queue") inner = `<div class="thread">${queueCard()}</div>`;
    if (wide) {
      return `<div class="dockwrap top">${dock("Ask about Root…", "")}</div><div class="scroll"><div class="body-pad">
        <div class="thread-tools" style="margin-bottom:var(--s-3)"><button class="btn btn-quiet" data-act="ledger">${I("back")}All verdicts</button></div>${inner}</div></div>`;
    }
    return `<div class="scroll"><div class="body-pad">${inner}</div></div><div class="dockwrap">${dock(placeholder, "")}</div>`;
  }

  // ── Rules section ──────────────────────────────────────────────
  function crumb(parts) {
    return `<nav class="inline-crumb" aria-label="Where this Rule sits">${parts.map((p, i) => (i < parts.length - 1 ? `<button data-act="${p.act || "outline"}">${esc(p.t)}</button>${Ism("right")}` : `<span>${esc(p.t)}</span>`)).join("")}</nav>`;
  }
  function searchField(value = "") {
    return `<form class="search s-rules" data-form="search" role="search" style="flex:1">${I("search")}<label class="vh" for="rs">Search Root’s Rules</label><input id="rs" class="input" placeholder="Search Root’s Rules" value="${esc(value)}" autocomplete="off"></form>`;
  }
  function outlineView() {
    const ch = outline.map((c, ci) => {
      const open = !!S.open[c.no];
      const kids = c.kids.map((s) => {
        const sub = s.kids.map((no) => `<li><button class="orow deep" data-act="rule" data-rule="${no}" aria-current="${isWide() && S.rule === no && S.rules === "rule"}"><span class="ruleno">${no}</span><span class="t">${esc(rules[no].title)}</span>${pageTag(rules[no].page)}</button></li>`).join("");
        return `<li><button class="orow" ${s.rule ? `data-act="rule" data-rule="${s.rule}" aria-current="${isWide() && S.rule === s.rule && S.rules === "rule"}"` : 'data-act="noop"'}><span class="ruleno">${s.no}</span><span class="t">${esc(s.title)}</span>${pageTag(s.page)}</button>${sub ? `<ul>${sub}</ul>` : ""}</li>`;
      }).join("");
      return `<li class="ch"><button class="chh" data-act="chapter" data-no="${c.no}" aria-expanded="${open}"><span class="ruleno">${c.no}</span><span class="t">${esc(c.title)}</span>${I("chev", "chev")}</button>${open && kids ? `<ul>${kids}</ul>` : ""}</li>`;
    }).join("");
    return `<div class="rules-top">${searchField(S.search)}</div>
      <div class="docs">${game.documents.map((d) => `<span class="tag">${Ism("file")}${esc(d.name)} · ${d.pages} p.</span>`).join("")}<span class="tag">${Ism("check")}Riverfolk included</span></div>
      <ul class="outline" aria-label="Rulebook outline">${ch}</ul>`;
  }
  function searchView() {
    const words = S.search.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const hits = Object.values(rules).filter((r) => words.length && words.every((w) => (r.title + " " + r.text.join(" ")).toLowerCase().includes(w)));
    return `<div class="rules-top">${searchField(S.search)}</div>
      <p style="font-size:14px;color:var(--on-table-muted);margin:0 0 var(--s-2) 2px">${hits.length} Rule${hits.length === 1 ? "" : "s"} for “${esc(S.search)}”, best first</p>
      ${hits.length ? `<ul class="hits">${hits.map((r) => {
        const para = r.text.find((t) => words.some((w) => t.toLowerCase().includes(w))) || r.text[0];
        return `<li><button class="hit" data-act="rule" data-rule="${r.no}"><span class="h"><span class="ruleno">${r.no}</span><span class="t">${esc(r.title)}</span>${pageTag(r.page)}</span><p>${highlight(para, words)}</p></button></li>`;
      }).join("")}</ul>` : `<div class="empty"><h3>No Rule mentions that</h3><p>Try another word, or ask it in Ask: the answer says when the Rulebook doesn’t cover something.</p></div>`}`;
  }
  function pageImg(n) {
    const have = [3, 4, 5, 6].includes(n);
    return have ? `<img class="pageimg" src="pages/root-law-p${n}.jpg" width="1007" height="1297" alt="Law of Root, page ${n}" loading="lazy">` : `<div class="pageimg" style="aspect-ratio:1007/1297"></div>`;
  }
  function ruleView(no, { review = false } = {}) {
    const r = rules[no];
    const backTo = !isWide() && S.from === "thread" ? [{ t: "Thread", act: "back-thread" }] : [{ t: "Outline" }];
    const linkRow = (label, ids) => (ids && ids.length ? `<p><b>${label}</b>${ids.map((id) => `<button data-act="rule" data-rule="${id}">${id} ${esc(rules[id].title)}</button>`).join(" ")}</p>` : "");
    const actions = review ? `<div class="actions-row"><button class="btn btn-secondary" data-act="noop">${Ism("pencil")}Fix path</button><button class="btn btn-secondary" data-act="noop">${Ism("merge")}Merge into previous</button><button class="btn btn-secondary" data-act="noop">${Ism("split")}Split</button><button class="btn btn-secondary del" data-act="noop">${Ism("trash")}Delete</button></div>` : "";
    return `${crumb([...backTo, ...r.path.map((t) => ({ t })), { t: `${r.no} ${r.title}` }])}
      <article class="card s-rules rulecard is-dealt">
        <div class="band"><span><span class="kind">Rule ·</span><span class="title"><span class="num">${r.no}</span> ${esc(r.title)}</span></span>${pageChip(no, "", true)}</div>
        <div class="body">${r.text.map((t) => `<p class="quote" style="font-size:17px">${esc(t)}</p>`).join("")}
          ${!review && (r.citedBy || r.references) ? `<div class="links">${linkRow("Cited by", r.citedBy)}${linkRow("Refers to", r.references)}</div>` : ""}
          ${actions}
        </div>
        <div class="foot"><span class="src">Law of Root · page ${r.page}</span><span></span></div>
      </article>
      <section class="page-sheet" aria-label="Page ${r.page}">
        <div class="ph"><h3>${Ism("book")}Page ${r.page}</h3><div class="pager"><button class="btn btn-icon btn-secondary" data-act="noop" aria-label="Previous page">${I("back")}</button><button class="btn btn-icon btn-secondary" data-act="noop" aria-label="Next page">${I("right")}</button><button class="btn btn-icon btn-secondary" data-act="noop" aria-label="Open the page full screen">${I("expand")}</button></div></div>
        ${pageImg(r.page)}
      </section>`;
  }
  function importView() {
    return `<div class="drop s-rules"><h3>Attach Root’s Rulebook</h3>
      <p>Add it as one or more PDFs: the rules, and any FAQ, errata or reference sheet. Reading takes a minute or two per PDF.</p>
      <button class="btn btn-primary" data-act="noop">${I("plus")}Choose PDFs</button></div>
      <p style="margin-top:var(--s-4);font-size:14px;color:var(--on-table-muted);max-width:56ch">After the import you check its outline. Ask and Rules search turn on once it’s accepted.</p>`;
  }
  function importingView() {
    return `<div class="banner s-rules" role="status">${I("clock")}<div><b>Reading 2 PDFs.</b> This takes a minute or two per PDF; the outline opens for review when it’s done.</div></div>
      <ul class="filelist">
        <li class="file"><span class="fi">PDF</span><div class="main"><div class="n">Root_Base_Law_Oct_2025.pdf</div><div class="m num">Reading page 19 of 32</div><div class="progress" aria-hidden="true"><i style="width:59%"></i></div></div></li>
        <li class="file"><span class="fi">PDF</span><div class="main"><div class="n">Root_FAQ.pdf</div><div class="m">Next, 4 pages</div></div></li>
      </ul>`;
  }
  function reviewList() {
    const rows = outline.filter((c) => c.kids.length).map((c) => `<li class="ch"><button class="chh" aria-expanded="true" data-act="noop"><span class="ruleno">${c.no}</span><span class="t">${esc(c.title)}</span>${I("chev", "chev")}</button><ul>${c.kids.map((s) => {
      const ids = [s.rule, ...s.kids].filter(Boolean);
      return ids.map((no) => `<li><button class="orow" data-act="review-rule" data-rule="${no}" aria-current="${S.reviewRule === no}"><span class="ruleno">${no}</span><span class="t">${esc(rules[no].title)}<span class="sub">${esc(firstSentence(rules[no].text[0]))}</span></span>${no === "3.3.1" ? '<span class="kindtag errata">Errata</span>' : ""}${pageTag(rules[no].page)}</button></li>`).join("");
    }).join("")}</ul></li>`).join("");
    return `<div class="banner s-rules">${I("rules")}<div><b>Check the outline.</b> Fix heading paths, merge, split or delete Rules, then accept it to turn on Ask and search.</div></div>
      <div class="review-bar" style="margin-top:var(--s-4)"><span class="count"><b class="num">214 Rules</b> from 2 PDFs · Law of Root, Root FAQ</span><span class="s-rules"><button class="btn btn-primary" data-act="accept">${I("check")}Accept outline</button></span></div>
      <details class="card" style="margin-bottom:var(--s-4)"><summary style="list-style:none;cursor:pointer;padding:14px 18px;font:700 16px/1 var(--font-display);display:flex;justify-content:space-between;align-items:center">Rename a heading everywhere ${I("chev")}</summary>
        <div class="body" style="padding-top:0;display:grid;gap:var(--s-3)"><div class="field"><label for="rh">Heading</label><select id="rh" class="input"><option>Choose a heading…</option><option>Key Concepts (14 Rules)</option></select></div><div class="field"><label for="rt">Rename to</label><input id="rt" class="input" placeholder="Leave empty to remove it"></div></div></details>
      <ul class="outline" aria-label="Outline to review">${rows}</ul>`;
  }

  function rulesBody() {
    const wide = isWide();
    let inner;
    if (S.rulebook === "none") inner = importView();
    else if (S.rulebook === "importing") inner = importingView();
    else if (S.rulebook === "review") {
      if (wide) inner = S.reviewRule ? ruleView(S.reviewRule, { review: true }) : `<div class="empty"><h3>Pick a Rule to check it</h3><p>Its page opens here beside the outline, with Fix path, Merge, Split and Delete.</p></div>`;
      else inner = S.reviewRule ? ruleView(S.reviewRule, { review: true }).replace('<button data-act="outline">Outline</button>', '<button data-act="review-list">Review</button>') : reviewList();
    } else if (S.rules === "search") inner = searchView();
    else if (S.rules === "rule") inner = ruleView(S.rule);
    else inner = outlineView();
    return `<div class="scroll"><div class="body-pad${wide ? " r-wrap" : ""}">${inner}</div></div>`;
  }

  // ── About section ──────────────────────────────────────────────
  function aboutBody() {
    const st = { ready: ["ready", "Ready"], review: ["review", "Needs review"], none: ["none", "No Rulebook"] };
    return `<div class="scroll"><div class="body-pad">
      <div class="nowplaying" style="margin-bottom:var(--s-5)">${mono("xs")}<p class="t"><b>Now playing</b>with Riverfolk, for everyone tonight</p><button class="btn btn-secondary" style="min-height:44px;padding:0 var(--s-3)" data-act="noop">Done playing</button></div>
      <article class="card s-neutral">
        <div class="band"><span><span class="kind">About ·</span><span class="title">${game.name}</span></span><span class="aside">Added by Dana</span></div>
        <div class="body" style="padding-bottom:0"><dl class="facts" style="margin-top:-16px">${game.facts.map(([k, v, n]) => `<div><dt>${k}</dt><dd>${v}${n ? `<small>${n}</small>` : ""}</dd></div>`).join("")}</dl></div>
        <div class="foot" style="padding-top:6px"><span class="src">Edit changes it for everyone</span><button class="btn btn-quiet" data-act="noop">${Ism("pencil")}Edit</button></div>
      </article>
      <h2 class="sec-h"><span>Expansions</span><button class="btn btn-quiet" data-act="noop">${Ism("plus")}Add</button></h2>
      <ul class="list">${game.expansions.map((e) => `<li><button class="lrow" style="width:100%;border:0;background:none;text-align:left;color:inherit" data-act="noop"><span class="main"><span class="t">${esc(e.name)}</span><span class="m">${esc(e.note)}</span></span><span class="status ${st[e.status][0]}">${st[e.status][1]}</span>${I("right", "chev")}</button></li>`).join("")}</ul>
      <h2 class="sec-h"><span>Rulebook</span></h2>
      <ul class="list"><li><button class="lrow" style="width:100%;border:0;background:none;text-align:left;color:inherit" data-act="to-rules"><span class="main"><span class="t">Law of Root, Root FAQ</span><span class="m">2 PDFs · 214 Rules · accepted</span></span><span class="status ready">Ready</span>${I("right", "chev")}</button></li></ul>
      <div class="danger-zone"><button class="btn btn-secondary btn-danger-quiet" data-act="remove">${Ism("trash")}Remove Root…</button></div>
    </div></div>`;
  }

  // ── Chrome ─────────────────────────────────────────────────────
  const navItems = (cur) => [
    ["home", "Tonight"], ["library", "Library"], ["wheel", "Pick"],
  ].map(([ic, l]) => `<a class="navitem${l === "Pick" ? " pick" : ""}" href="#" data-act="noop">${I(ic)}<span class="lbl">${l}</span></a>`).join("");
  function rail() {
    return `<nav class="rail" aria-label="Game night">
      <div class="brand">Game Night</div>${navItems()}
      <div class="sep"></div><div class="now"><span class="live" style="width:7px;height:7px;border-radius:50%;background:var(--ask);display:inline-block"></span><span class="lbl">Now playing</span></div>
      <a class="navitem" href="#" aria-current="page" data-act="noop">${mono("xs")}<span class="lbl">Root</span></a>
      <div class="foot"><button class="namechip" data-act="noop"><span class="av">MA</span><span class="nm">Maya</span>${Ism("chev")}</button></div>
    </nav>`;
  }
  function bottombar() {
    return `<nav class="bottombar" aria-label="Game night">${navItems()}<a class="navitem" href="#" aria-current="page" data-act="noop">${mono("xs")}<span class="lbl"><span class="live"></span>Root</span></a></nav>`;
  }
  function tabs(list) {
    const sec = list.includes(S.section) ? S.section : list[0];
    const cls = { ask: "s-ask", rules: "s-rules", about: "s-neutral" };
    const ic = { ask: "ask", rules: "rules", about: "about" };
    const lbl = { ask: "Ask", rules: "Rules", about: "About" };
    const edge = { ask: "var(--ask)", rules: "var(--rules)", about: "var(--on-table-muted)" }[sec];
    return `<div class="sectabs"><div class="tabs" role="tablist" aria-label="${game.name}">${list.map((t) => `<button class="tab ${cls[t]}" role="tab" aria-selected="${t === sec}" data-act="tab" data-tab="${t}"><i>${Ism(ic[t])}</i>${lbl[t]}</button>`).join("")}</div><div class="tabs-edge" style="--edge:${edge}"></div></div>`;
  }
  function header(compact) {
    if (compact) return "";
    return `<header class="ghead">${mono()}<div><h1>${game.name}</h1><p class="playing"><span class="live" aria-hidden="true"></span>Now playing with <b>Riverfolk</b></p></div></header>`;
  }
  function topbar() {
    const drilled = (S.section === "ask" && !["ledger"].includes(S.ask) && S.rulebook === "accepted") || (S.section === "rules" && (S.rules === "rule" || S.reviewRule) && S.rulebook !== "none");
    const backAct = S.section === "ask" ? "ledger" : S.from === "thread" ? "back-thread" : S.rulebook === "review" ? "review-list" : "outline";
    return `<div class="topbar phone-only">
      <button class="iconbtn" data-act="${drilled ? backAct : "noop"}" aria-label="${drilled ? "Back" : "Back to Library"}">${I("back")}</button>
      ${drilled ? `<span class="crumb">${mono("xs")}${game.name}</span>` : `<span></span>`}
      <button class="namechip" data-act="noop"><span class="av">MA</span>Maya${Ism("chev")}</button></div>${header(drilled)}`;
  }

  function render(fresh = false) {
    const wide = isWide();
    const app = $("#app");
    const reviewing = wide && S.rulebook === "review";
    let html;
    if (!wide) {
      const sec = S.section;
      html = `<div class="game"><section class="pane pane-left" aria-label="${game.name}">${topbar()}${tabs(["ask", "rules", "about"])}
        ${sec === "ask" ? askBody() : sec === "rules" ? rulesBody() : aboutBody()}</section></div>${bottombar()}`;
    } else {
      const leftSec = S.section === "about" ? "about" : "ask";
      const left = reviewing
        ? `<header class="ghead">${mono()}<div><h1>${game.name}</h1><p class="playing">Rulebook in review</p></div></header>${tabs(["rules"])}<div class="scroll"><div class="body-pad">${reviewList()}</div></div>`
        : `<header class="ghead">${mono()}<div><h1>${game.name}</h1><p class="playing"><span class="live" aria-hidden="true"></span>Now playing with <b>Riverfolk</b></p></div></header>${tabs(["ask", "about"]).replace(/aria-selected="(true|false)"/g, (m, v, o, s) => m)}${leftSec === "ask" ? askBody() : aboutBody()}`;
      const rhMeta = S.rulebook === "accepted" ? (S.rules === "rule" ? "Opened from the Thread" : "Law of Root · 214 Rules") : "";
      const right = `<div class="rhead s-rules"><div class="tabs"><span class="tab" aria-selected="true"><i>${Ism("rules")}</i>${reviewing ? "Page" : "Rules"}</span></div><span class="meta">${reviewing ? (S.reviewRule ? `${S.reviewRule} · page ${rules[S.reviewRule].page}` : "") : rhMeta}</span></div><div class="tabs-edge rhead-edge" style="--edge:var(--rules)"></div>${rulesBody()}`;
      html = `${rail()}<div class="game${reviewing ? " reviewing" : ""}"><section class="pane pane-left" aria-label="${leftSec === "ask" ? "Ask" : "About"}">${left}</section><section class="pane pane-right" aria-label="Rules">${right}</section></div>`;
    }
    // On wide the left tab row only switches Ask/About; selection follows S.section
    app.innerHTML = html;
    if (wide && !reviewing) {
      app.querySelectorAll('.pane-left .tab').forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === (S.section === "about" ? "about" : "ask"))));
      const edge = app.querySelector(".pane-left .tabs-edge"); if (edge) edge.style.setProperty("--edge", S.section === "about" ? "var(--on-table-muted)" : "var(--ask)");
    }
    $("#proto-select").value = S.screen;
    $$("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === theme)));
    $$("[data-deck]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.deck === "1") === deck)));
    if (S.dialog === "remove") openRemove();
    startStream();
  }
  const $$ = (s) => document.querySelectorAll(s);

  // Streaming: elapsed timer and words arriving
  let timer;
  function startStream() {
    clearInterval(timer);
    const el = $("[data-elapsed]"), st = $("[data-stream]");
    if (!el) return;
    let s = 14;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (st) {
      const words = st.textContent.split(" ");
      st.innerHTML = '<span class="caret" aria-hidden="true"></span>';
      const caret = st.lastChild;
      let i = 0;
      const add = () => {
        if (i >= words.length) return;
        const w = document.createElement("span");
        w.className = "w";
        w.textContent = (i ? " " : "") + words[i++];
        st.insertBefore(w, caret);
        if (!reduce) setTimeout(add, 260);
      };
      if (reduce) words.forEach(add); else add();
    }
    timer = setInterval(() => { s++; el.textContent = `0:${String(s).padStart(2, "0")}`; if (s > 40) clearInterval(timer); }, 1000);
  }

  function openRemove() {
    const d = $("#dlg-remove");
    if (!d.open) d.showModal();
  }

  // ── Events ─────────────────────────────────────────────────────
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (b.tagName === "A") e.preventDefault();
    switch (act) {
      case "thread": set({ ask: "thread", thread: +b.dataset.id, rules: "rule", rule: threads.find((t) => t.id === +b.dataset.id).questions[0].cited[0], from: null }); $(".scroll")?.scrollTo(0, 0); break;
      case "ledger": set({ ask: "ledger", query: "" }); break;
      case "tab": set({ section: b.dataset.tab, from: null }); break;
      case "cite": set(isWide() ? { rules: "rule", rule: b.dataset.rule } : { section: "rules", rules: "rule", rule: b.dataset.rule, from: "thread" }); break;
      case "rule": set({ rules: "rule", rule: b.dataset.rule, ...(isWide() ? {} : { section: "rules", from: null }) }); break;
      case "outline": set({ rules: "outline", from: null }); break;
      case "back-thread": set({ section: "ask", from: null }); break;
      case "chapter": S.open[b.dataset.no] = !S.open[b.dataset.no]; render(); break;
      case "to-rules": set({ section: "rules" }); break;
      case "review-rule": set({ reviewRule: b.dataset.rule }); break;
      case "review-list": set({ reviewRule: null }); break;
      case "accept": set({ rulebook: "accepted", rules: "outline", reviewRule: null }); break;
      case "remove": S.dialog = "remove"; openRemove(); break;
      case "clear": set({ query: "" }); $("#q")?.focus(); break;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "q" && (S.ask === "ledger" || (isWide() && S.ask === "thread"))) {
      const pos = e.target.selectionStart;
      S.query = e.target.value; if (isWide()) S.ask = "ledger";
      render();
      const i = $("#q"); i.focus(); i.setSelectionRange(pos, pos);
    }
    if (e.target.id === "rs") {
      const pos = e.target.selectionStart;
      S.search = e.target.value; S.rules = S.search.trim().length >= 3 ? "search" : "outline";
      render();
      const i = $("#rs"); i.focus(); i.setSelectionRange(pos, pos);
    }
  });
  document.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.target.dataset.form === "ask") set({ ask: "stream", query: "" });
  });
  $("#dlg-remove").addEventListener("close", () => { S.dialog = null; $("[data-act=remove]")?.focus(); });

  // Prototype bar
  const sel = $("#proto-select");
  sel.innerHTML = SCREENS.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");
  sel.addEventListener("change", () => go(sel.value));
  const step = (d) => { const i = SCREENS.findIndex((s) => s.id === S.screen); go(SCREENS[(i + d + SCREENS.length) % SCREENS.length].id); };
  $("#proto-prev").onclick = () => step(-1);
  $("#proto-next").onclick = () => step(1);
  $$("[data-theme-set]").forEach((b) => (b.onclick = () => { theme = b.dataset.themeSet; applyTheme(); writeHash(); render(); }));
  $$("[data-deck]").forEach((b) => (b.onclick = () => { deck = b.dataset.deck === "1"; writeHash(); render(); }));
  $("#proto-min").onclick = () => $(".proto").classList.toggle("min");
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select,[contenteditable]") || $("dialog[open]")) return;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });
  wideMQ.addEventListener("change", () => render());
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { applyTheme(); });
  readHash();
})();
