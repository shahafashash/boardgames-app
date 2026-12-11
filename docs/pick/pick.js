// PROTOTYPE: throwaway wiring for Pick (nominations, the Wheel, the Vote, Picked), one card per stage.
// Not production code: no server, no persistence. The "server" decisions (the Wheel's landing,
// the Vote's count, the suggestions) are faked here so every state can be reached.
window.makePick = (U) => {
  const { esc, I, Ism, mono, game } = U;
  const D = window.DATA;
  const MODES = [["competitive", "Competitive"], ["co-op", "Co-op"], ["solo", "Solo"]];
  const TIMES = [[null, "Any"], [30, "30 min"], [60, "1 hour"], [90, "90 min"], [120, "2 hours"]];
  const WEIGHTS = [[null, "Any"], ["light", "Light"], ["medium", "Medium"], ["heavy", "Heavy"]];
  const WEIGHT_RANGE = { light: [1, 2], medium: [2, 3], heavy: [3, 5] };
  const MAX = 6;

  // ── What fits: a base Game, played with the Expansion it needs ──
  function candidate(g, f) {
    let x = null, max = g.max;
    if (f.players > g.max && g.reach && f.players <= g.reach.max) { x = g.reach.with; max = g.reach.max; }
    if (f.players < g.min || f.players > max) return null;
    if (f.time && g.maxMin > f.time) return null;
    if (f.weight) { const [lo, hi] = WEIGHT_RANGE[f.weight]; if (g.cx < lo || g.cx > hi) return null; }
    if (f.modes.length && !f.modes.some((m) => g.modes.includes(m))) return null;
    return { g, x, players: `${g.min}–${max}` };
  }
  const fits = (f) => D.games.map((g) => candidate(g, f)).filter(Boolean);
  const cand = (name, f) => candidate(game(name), f) || { g: game(name), x: null, players: `${game(name).min}–${game(name).max}` };
  // When nothing fits: the filter that removed the most, loosened in one tap
  function loosen(f) {
    const tries = [
      ["time", { ...f, time: null }, "Drop the time limit"],
      ["weight", { ...f, weight: null }, "Any complexity"],
      ["modes", { ...f, modes: [] }, "Any Mode"],
    ].filter(([k]) => (k === "modes" ? f.modes.length : f[k]));
    let best = null;
    for (const [k, to, label] of tries) { const n = fits(to).length; if (n && (!best || n > best.n)) best = { k, to, label, n }; }
    return best;
  }
  const filterLine = (f) => [`${f.players} players`, f.time ? `up to ${f.time === 120 ? "2 hours" : f.time === 60 ? "1 hour" : f.time + " min"}` : "any length", f.weight ? `${f.weight} complexity` : null, f.modes.length ? f.modes.map((m) => MODES.find((x) => x[0] === m)[1]).join(" or ") : null].filter(Boolean).join(" · ");
  const withX = (c) => (c.x ? ` <span class="withx">with ${esc(c.x)}</span>` : "");
  const meta = (c) => `<b>${c.players}</b> players · <b>${c.g.time}</b> min`;

  // ── Stages ───────────────────────────────────────────────────
  // P = S.pk: { phase, starter, f, draft, noms:[{name,by}], way, landing, ranks:{name:place}, sent, voted, waiting, left, result, peek, timerPick, error, spun }
  const P = () => U.S.pk;
  // The deal plays only when a new stage arrives, never on a tap inside the same card
  let lastPhase = null;
  const stageKey = () => (P().loading ? "loading" : P().phase + (P().counting ? "+count" : ""));
  const dealt = () => (stageKey() !== lastPhase && !(P().counting) ? " is-dealt" : "");
  const phaseChanged = () => stageKey() !== lastPhase;
  const isStarter = () => P().starter === U.S.me;
  const pset = (patch) => U.set({ pk: { ...P(), ...patch } });
  const running = () => (P().noms.length ? P().noms.map((n) => cand(n.name, P().f)) : P().suggested.map((n) => cand(n, P().f)));

  function band(kind, title, aside = "") {
    return `<div class="band"><span><span class="kind">${kind} ·</span><span class="title">${title}</span></span>${aside ? `<span class="aside num">${aside}</span>` : ""}</div>`;
  }
  // The earlier stage, tucked behind the current card with its one-line summary. Tap to look back.
  function tucked() {
    const p = P();
    let k, line;
    if (p.phase === "nominating") { k = "Table set"; line = `<b>${filterLine(p.f)}</b>`; }
    else if (p.phase === "wheel" || p.phase === "vote") { k = p.noms.length ? "Nominated" : "Suggested"; const list = running(); line = `<b>${list.length} Games</b> · ${list.map((c) => esc(c.g.name)).join(", ")}`; }
    else if (p.phase === "picked") { k = p.way === "wheel" ? "Wheel" : "Vote"; line = p.way === "wheel" ? `<b>Spun by ${esc(p.starter)}</b> · ${running().length} Games, each equally likely` : `<b>${p.voted.length} of ${p.voted.length + p.waiting.length} voted</b> · closed${p.closedBy ? ` by ${esc(p.closedBy)}` : p.waiting.length ? " when the timer ran out" : " when everyone had voted"}`; }
    else return "";
    return `<button class="card s-neutral tucked stagecard" data-act="pk-peek" aria-expanded="${!!p.peek}" aria-controls="peek"><div class="band thin"></div><p><span class="tk">${k} ·</span> ${line}</p></button>`;
  }
  // Looking back: everything decided so far, read-only, inside the current card's place
  function peek() {
    const p = P();
    const list = running();
    return `<section class="peek" id="peek" aria-label="How we got here">
      <dl>
        <div><dt>Table set by ${esc(p.starter)}</dt><dd>${filterLine(p.f)}</dd></div>
        ${p.phase !== "nominating" ? `<div><dt>${p.noms.length ? "Nominated" : "Suggested by the app"}</dt><dd>${list.map((c) => `<span class="pn">${mono(c.g, "xs")}${esc(c.g.name)}${p.noms.length ? `<small> · ${esc(p.noms.find((n) => n.name === c.g.name).by)}</small>` : ""}</span>`).join("")}</dd></div>` : ""}
      </dl>
      <button class="btn btn-quiet" data-act="pk-peek">${Ism("chev")}Back to ${p.phase === "nominating" ? "nominating" : p.phase === "picked" ? "the result" : p.phase === "vote" ? "the Vote" : "the Wheel"}</button>
    </section>`;
  }

  // 0 · No Pick open
  function none() {
    return `<section class="empty pk-empty" aria-labelledby="pk-none">
      <div class="slot" aria-hidden="true"><i></i><i></i><i></i></div>
      <h3 id="pk-none">No Pick open</h3>
      <p>Start one to choose the next Game together: you set the players and time, everyone nominates, then the Wheel or a Vote decides.</p>
      ${U.S.playing ? `<p class="small">${esc(U.S.playing)} is Now Playing. The Pick’s winner takes its place.</p>` : ""}
      <div class="acts s-pick"><button class="btn btn-primary" data-act="pk-start">${Ism("wheel")}Start a Pick</button></div>
    </section>`;
  }

  // 1 · Set the table (the starter); everyone else waits
  function setTable() {
    const p = P(), d = p.draft;
    if (!isStarter()) {
      return `<article class="card s-neutral stagecard${dealt()}" aria-labelledby="st-t">${band("Pick", `<span id="st-t">${esc(p.starter)} is setting the table</span>`)}
        <div class="body"><p class="lead-p">Players and time come first. You can nominate as soon as they’re set.</p>
        <div class="ghostrows" aria-hidden="true"><i></i><i></i><i></i></div></div>
        <div class="foot"><span class="src">${I("users")}${U.present().length} here tonight</span></div></article>`;
    }
    const n = fits(d).length;
    const chips = (list, key) => list.map(([v, l]) => `<button class="pchip" aria-pressed="${d[key] === v}" data-act="pk-f" data-k="${key}" data-v="${v}">${l}</button>`).join("");
    return `<section class="card s-neutral stagecard${dealt()} setcard" aria-labelledby="st-t">
      ${band("Set the table", `<span id="st-t">What are we up for?</span>`)}
      <div class="body">
        <div class="frow"><span class="flab" id="pl-l">Players</span>
          <div class="stepper" role="group" aria-labelledby="pl-l"><button type="button" class="sbtn" data-act="pk-pl" data-d="-1" aria-label="One fewer player"${d.players <= 1 ? " disabled" : ""}>−</button><output class="num" aria-live="polite">${d.players}</output><button type="button" class="sbtn" data-act="pk-pl" data-d="1" aria-label="One more player"${d.players >= 12 ? " disabled" : ""}>+</button></div>
          <span class="fnote">${d.players === U.present().length ? "Everyone here tonight" : `${U.present().length} here tonight`}</span></div>
        <div class="frow"><span class="flab" id="tm-l">Time we have</span><div class="chips" role="group" aria-labelledby="tm-l">${chips(TIMES, "time")}</div></div>
        <div class="frow"><span class="flab" id="cx-l">Complexity</span><div class="chips" role="group" aria-labelledby="cx-l">${chips(WEIGHTS, "weight")}</div></div>
        <div class="frow"><span class="flab" id="md-l">Mode <small>any if none</small></span><div class="chips" role="group" aria-labelledby="md-l">${MODES.map(([v, l]) => `<button class="pchip" aria-pressed="${d.modes.includes(v)}" data-act="pk-mode" data-v="${v}">${l}</button>`).join("")}</div></div>
      </div>
      <div class="cardacts"><p class="fitcount" aria-live="polite"><b class="num">${n}</b> ${n === 1 ? "Game fits" : "Games fit"}</p><button class="btn btn-primary" data-act="pk-setf">Open nominations${Ism("right")}</button></div>
    </section>`;
  }

  // 2 · Nominate
  function nominate() {
    const p = P(), list = fits(p.f);
    const full = p.noms.length >= MAX;
    const rows = p.noms.map((nm) => {
      const c = cand(nm.name, p.f);
      return `<li class="nrow">${mono(c.g)}<span class="n"><b>${esc(c.g.name)}${withX(c)}</b><small>${meta(c)} · by ${nm.by === U.S.me ? "you" : esc(nm.by)}</small></span><button class="btn btn-icon btn-quiet" data-act="pk-wd" data-g="${esc(c.g.name)}" aria-label="Withdraw ${esc(c.g.name)}">${Ism("close")}</button></li>`;
    }).join("");
    const empties = Array.from({ length: Math.min(1, MAX - p.noms.length) }, (_, i) => `<li class="nrow slotrow"><span class="slotmono" aria-hidden="true">${Ism("plus")}</span><span class="n">${i === 0 ? (p.noms.length ? `${MAX - p.noms.length} more can go on` : "Nothing nominated yet") : "If nobody nominates, the app suggests up to 6"}</span></li>`).join("");
    let foot;
    if (!list.length) foot = "";
    else if (isStarter()) {
      foot = p.timerPick
        ? `<div class="cardacts votego"><span class="flab" id="tmr-l">Vote timer</span><div class="chips" role="group" aria-labelledby="tmr-l">${[[0, "None"], [120, "2 min"], [300, "5 min"], [600, "10 min"]].map(([v, l]) => `<button class="pchip" aria-pressed="${p.timer === v}" data-act="pk-timer" data-v="${v}">${l}</button>`).join("")}</div>
            <div class="row2"><button class="btn btn-quiet" data-act="pk-novote">Back</button><button class="btn btn-primary" data-act="pk-vote">Start the Vote${Ism("right")}</button></div></div>`
        : `<div class="cardacts two"><span class="s-pick"><button class="btn btn-primary" data-act="pk-spin">${Ism("wheel")}Spin the Wheel</button></span><button class="btn btn-secondary" data-act="pk-votepick">Start a Vote</button></div>
           ${p.noms.length ? "" : `<p class="cardnote">Nobody has nominated: the app will suggest up to 6 Games that fit.</p>`}`;
    } else foot = `<p class="cardnote">${esc(p.starter)} starts the Wheel or a Vote when the group is ready.</p>`;
    const nofit = !list.length ? (() => {
      const l = loosen(p.f);
      return `<div class="body nofit"><h3>No Game fits ${filterLine(p.f)}</h3><p>${l ? `The ${l.k === "weight" ? "complexity" : l.k === "modes" ? "Mode" : "time"} filter ruled out the most.` : "Try fewer players."}</p>
        ${l ? (isStarter() ? `<button class="btn btn-secondary" data-act="pk-loosen">${l.label} · ${l.n} fit</button>` : `<p class="small">${esc(p.starter)} can loosen it.</p>`) : ""}
        ${isStarter() ? `<button class="btn btn-quiet" data-act="pk-refilter">Change the table</button>` : ""}</div>`;
    })() : "";
    return `<article class="card s-neutral stagecard${dealt()}" aria-labelledby="nm-t">
      ${band("Nominate", `<span id="nm-t">${list.length ? `${p.noms.length} of ${MAX} on the table` : "Nothing fits"}</span>`)}
      ${nofit || `<ul class="nlist">${rows}${empties}</ul>${foot}`}
    </article>`;
  }
  // Games that fit: under the stack on the phone, the right pane on wide screens
  function fitList() {
    const p = P(), list = p.phase === "filtering" ? fits(p.draft) : fits(p.f);
    const noms = new Set(p.noms.map((n) => n.name));
    const full = p.noms.length >= MAX;
    const open = p.phase === "nominating";
    const items = list.map((c) => {
      const on = noms.has(c.g.name);
      const act = !open ? "" : on ? `<span class="nomd">${Ism("check")}Nominated</span>` : `<button class="btn btn-secondary nombtn" data-act="pk-nom" data-g="${esc(c.g.name)}"${full ? " disabled" : ""} aria-label="Nominate ${esc(c.g.name)}">${Ism("plus")}Nominate</button>`;
      return `<li class="frow2${on ? " on" : ""}">${mono(c.g)}<span class="n"><b>${esc(c.g.name)}${withX(c)}</b><small>${meta(c)}</small></span>${act}</li>`;
    }).join("");
    if (!list.length) return "";
    return `<section class="fitlist" aria-labelledby="fl-h"><h2 class="sec-h" id="fl-h">${list.length} ${list.length === 1 ? "Game fits" : "Games fit"}<small>${p.phase === "filtering" ? "Updates as the table is set" : full ? "6 nominated: withdraw one to swap" : filterLine(p.f)}</small></h2><ul>${items}</ul></section>`;
  }

  // 3a · The Wheel: a cardboard spinner. The server decided the landing; every phone plays the same spin.
  function spinnerSVG(list, landing) {
    const n = list.length, R = 140, C = 150;
    const win = Math.floor(landing * n);
    const seg = list.map((c, i) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2;
      const p0 = [C + R * Math.cos(a0), C + R * Math.sin(a0)], p1 = [C + R * Math.cos(a1), C + R * Math.sin(a1)];
      const t = [C + R * 0.66 * Math.cos(am), C + R * 0.66 * Math.sin(am)];
      return `<g class="seg${i === win ? " win" : ""}" style="--h:var(--g-${c.g.hue});--dx:${(7 * Math.cos(am)).toFixed(1)}px;--dy:${(7 * Math.sin(am)).toFixed(1)}px"><path d="M${C} ${C}L${p0[0].toFixed(1)} ${p0[1].toFixed(1)}A${R} ${R} 0 ${n === 1 ? 1 : 0} 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}Z"/><text x="${t[0].toFixed(1)}" y="${t[1].toFixed(1)}">${esc(c.g.mono)}</text></g>`;
    }).join("");
    return `<svg class="spinner" viewBox="0 0 300 300" role="img" aria-label="The Wheel, ${n} Games in equal parts">
      <circle class="rim" cx="${C}" cy="${C}" r="${R + 6}"/><circle class="under" cx="${C}" cy="${C}" r="${R}"/>${seg}<circle class="hubring" cx="${C}" cy="${C}" r="${R}"/>
      <g class="arrow" style="--to:${(landing * 360).toFixed(1)}deg"><path d="M150 30 L162 150 L150 172 L138 150 Z"/></g>
      <circle class="hub" cx="${C}" cy="${C}" r="11"/></svg>`;
  }
  function wheel() {
    const p = P(), list = running(), win = list[Math.floor(p.landing * list.length)];
    return `<article class="card s-neutral stagecard${dealt()} wheelcard${p.spun ? " landed" : ""}" aria-labelledby="wh-t">
      ${band("Wheel", `<span id="wh-t">${p.spun ? `Landed on ${esc(win.g.name)}` : "Spinning…"}</span>`)}
      <div class="spinwrap">${spinnerSVG(list, p.landing)}</div>
      <ul class="legend">${list.map((c, i) => `<li class="${p.spun && c === win ? "win" : ""}">${mono(c.g, "xs")}<span>${esc(c.g.name)}</span></li>`).join("")}</ul>
      <p class="cardnote">${p.suggested && !p.noms.length ? "Suggested by the app, since nobody nominated. " : ""}Every Game equally likely · spun by ${p.starter === U.S.me ? "you" : esc(p.starter)}</p>
      <p class="vh" aria-live="assertive">${p.spun ? `The Wheel landed on ${esc(win.g.name)}.` : ""}</p>
    </article>`;
  }

  // 3b · The Vote: rank your top three (3, 2 and 1 points)
  const PLACES = ["1st", "2nd", "3rd"];
  // "you and Tamar" on your own phone; never your name in the third person
  const names = (list) => { const n = list.map((x) => (x === U.S.me ? "you" : esc(x))).sort((a, b) => (a === "you" ? -1 : b === "you" ? 1 : 0)); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n.at(-1) : n[0]; };
  // The Vote's own rows, with the points grown behind them
  function pointRows(r) {
    const top = r.table[0].points;
    return r.table.map((t) => { const c = cand(t.name, P().f); const win = t.name === r.winner; return `<li><div class="vrow scored${win ? " win" : ""}" style="--p:${top ? (t.points / top).toFixed(3) : 0}">${mono(c.g)}<span class="n"><b>${esc(c.g.name)}${withX(c)}</b><span class="meta2"><small>${t.points === 1 ? "1 point" : `${t.points} points`}</small>${t.points ? `<span class="fill" aria-hidden="true"></span>` : ""}</span></span><span class="slot1"><b class="pts num">${t.points}</b></span></div></li>`; }).join("");
  }
  function vote() {
    const p = P(), list = running(), need = Math.min(3, list.length);
    const placed = Object.keys(p.ranks).length;
    const lockR = (p.sent && !p.editing) || p.counting;
    const rows = p.counting ? pointRows(p.result) : list.map((c) => {
      const mine = p.ranks[c.g.name];
      const label = mine !== undefined ? `, your ${PLACES[mine]}` : "";
      return `<li><button class="vrow${mine !== undefined ? " ranked" : ""}" data-act="pk-rank" data-g="${esc(c.g.name)}" aria-pressed="${mine !== undefined}"${lockR ? " disabled" : ""} aria-label="${esc(c.g.name)}${label}">${mono(c.g)}<span class="n"><b>${esc(c.g.name)}${withX(c)}</b><small>${c.g.time} min</small></span><span class="slot1">${mine !== undefined ? `<span class="place">${PLACES[mine]}</span>` : ""}</span></button></li>`;
    }).join("");
    const total = p.voted.length + p.waiting.length;
    const bars = Array.from({ length: total }, (_, i) => `<i class="${i < p.voted.length ? "on" : ""}"></i>`).join("");
    const lock = p.sent && !p.editing;
    const time = p.timer ? `<span class="timer num" data-timer>${Math.floor(p.left / 60)}:${String(p.left % 60).padStart(2, "0")}</span>` : "";
    return `<article class="card s-neutral stagecard${dealt()}" aria-labelledby="vt-t">
      ${band("Vote", `<span id="vt-t">${p.counting ? "Counting the points" : lock ? "Your ranking is in" : `Rank your top ${need}`}</span>`, p.counting ? "" : time)}
      <p class="cardnote top">${p.counting ? "3 points for a 1st, 2 for a 2nd, 1 for a 3rd." : lock ? "You can change it until the Vote closes." : `Tap your favourite first, then your next${need > 2 ? " two" : ""}. 1st gets 3 points, 2nd 2, 3rd 1.`}</p>
      <ul class="vlist">${rows}</ul>
      <div class="vstat"><div class="progress" aria-hidden="true">${bars}</div>
        <button class="whobtn" data-act="pk-who" aria-expanded="${!!p.who && !U.isWide() && !p.counting}"${U.isWide() || p.counting ? " disabled" : ""}><span>${p.counting ? `Closed · <b class="num">${p.voted.length} of ${total}</b> voted` : `<b class="num">${p.voted.length} of ${total}</b> voted${p.waiting.length ? ` · waiting for ${names(p.waiting)}` : ""}`}</span>${Ism("chev")}</button>
        ${p.who && !U.isWide() && !p.counting ? `<ul class="wholist">${[...p.voted.map((n) => [n, true]), ...p.waiting.map((n) => [n, false])].map(([n, v]) => `<li><span class="av sm">${esc(n.slice(0, 2).toUpperCase())}</span>${esc(n)}${n === U.S.me ? " (you)" : ""}<span class="st ${v ? "ok" : ""}">${v ? `${Ism("check")}Voted` : "Not yet"}</span></li>`).join("")}</ul>` : ""}
      </div>
      ${p.counting ? "" : `<div class="cardacts">
        ${lock ? `<button class="btn btn-secondary" data-act="pk-edit">Change my vote</button>` : `<button class="btn btn-primary" data-act="pk-send"${placed === need ? "" : " disabled"}>${p.sent ? "Send my new ranking" : placed === need ? "Send my ranking" : `Rank ${need - placed} more`}</button>`}
        ${isStarter() ? `<button class="btn btn-quiet" data-act="pk-close">Close the Vote now</button>` : ""}
      </div>`}
    </article>`;
  }

  // 4 · Picked: the coral card. The winner is Now Playing for everyone.
  function picked() {
    const p = P(), list = running(), r = p.result;
    const win = r ? cand(r.winner, p.f) : list[Math.floor(p.landing * list.length)];
    const replaced = p.replaced;
    let detail = "";
    if (p.way === "vote") {
      const top = r.table[0].points;
      detail = `${r.draw ? `<div class="banner s-neutral">${I("dice")}<span>${r.draw.join(" and ")} tied on ${top} points; <b>the draw chose ${esc(win.g.name)}</b>.</span></div>` : ""}
        <details class="ranks"><summary>How everyone ranked${Ism("chev")}</summary><ul>${r.rankings.map(([who, games]) => `<li><b>${esc(who)}</b><span>${games.map((g, i) => `<span class="rk"><i class="num">${i + 1}</i>${esc(g)}</span>`).join("")}</span></li>`).join("")}</ul>${p.waiting.length ? `<p class="small">${names(p.waiting)} didn’t vote, so no points came from ${p.waiting.length > 1 ? "them" : p.waiting[0] === U.S.me ? "you" : "them"}.</p>` : ""}</details>`;
    } else {
      detail = `<p class="pnote">The Wheel landed on ${esc(win.g.name)}, 1 of ${list.length} Games, each equally likely.</p>`;
    }
    return `<article class="card s-pick stagecard${dealt()} pickedcard" aria-labelledby="pd-t">
      <div class="band"><span><span class="kind">Picked ·</span><span class="verdict" id="pd-t">${esc(win.g.name)}</span></span></div>
      <div class="body">
        <div class="winrow">${mono(win.g, "lg")}<div><p class="np-line"><span class="live" aria-hidden="true"></span><span><b>Now Playing</b> for everyone${win.x ? ` with ${esc(win.x)}` : ""}</span></p><p class="small">${meta(win)}${replaced ? ` · replaces ${esc(replaced)}` : ""}</p></div></div>
      </div>
      ${p.way === "vote" ? `<ol class="vlist">${pointRows(r)}</ol>` : ""}
      <div class="body after">${detail}</div>
      <div class="cardacts"><span class="s-neutral grow"><button class="btn btn-primary" data-act="opengame" data-game="${esc(win.g.name)}">${Ism("ask")}<span class="ell">Open ${esc(win.g.name)}</span></button></span></div>
      <div class="subacts"><button class="btn btn-quiet" data-act="pk-done">${Ism("check")}Done with this Pick</button><button class="btn btn-quiet" data-act="pk-again">${Ism("wheel")}Run another</button></div>
    </article>`;
  }

  // Loading and error
  const loading = () => `<article class="card s-neutral stagecard" aria-busy="true" aria-label="Loading the Pick"><div class="band skelband"></div><div class="body" style="display:grid;gap:14px">${[70, 55, 62, 48].map((w) => `<div style="display:flex;gap:12px;align-items:center"><div class="skel" style="width:44px;height:44px;border-radius:10px"></div><div style="flex:1;display:grid;gap:8px"><div class="skel" style="width:${w}%"></div><div class="skel" style="width:${w - 22}%;height:10px"></div></div></div>`).join("")}</div></article>`;
  const errorBanner = () => P().error ? `<div class="banner s-danger pk-error" role="alert">${I("info")}<span><b>Your nomination didn’t reach the Host’s laptop.</b> Check you’re on the house Wi-Fi, then try again.</span><span class="act"><button class="btn btn-secondary" data-act="pk-retry">Try again</button></span></div>` : "";

  // Here tonight, with each Member's part in this stage (wide screens' side pane)
  function tablePane() {
    const p = P();
    const people = U.present().map((m) => m.name);
    const status = (n) => {
      if (p.phase === "vote") return p.voted.includes(n) ? `<span class="st ok">${Ism("check")}Voted</span>` : `<span class="st">Not yet</span>`;
      if (p.phase === "picked" && p.way === "vote") return p.voted.includes(n) ? `<span class="st ok">${Ism("check")}Voted</span>` : `<span class="st">Didn’t vote</span>`;
      return `<span class="st">${p.noms.filter((x) => x.by === n).length || ""}${p.noms.some((x) => x.by === n) ? " nominated" : ""}</span>`;
    };
    return `<section class="tablepane" aria-labelledby="tp-h"><h2 class="sec-h" id="tp-h">Here tonight<small class="num">${people.length}</small></h2>
      <ul class="wholist on-table">${people.map((n) => `<li${n === U.S.me ? ' class="me"' : ""}><span class="av sm">${esc(n.slice(0, 2).toUpperCase())}</span>${esc(n)}${n === U.S.me ? " (you)" : ""}${n === p.starter ? '<span class="starter">started the Pick</span>' : ""}${status(n)}</li>`).join("")}</ul>
      ${p.phase === "wheel" ? `<p class="small">Every phone plays this same spin.</p>` : ""}</section>`;
  }

  function stack() {
    const p = P();
    if (p.loading) return loading();
    if (p.phase === "none") return none();
    const card = { filtering: setTable, nominating: nominate, wheel, vote, picked }[p.phase]();
    return `<div class="stack">${tucked()}${p.peek ? peek() : ""}${p.peek ? "" : card}</div>`;
  }

  function screen() {
    const p = P();
    const sub = p.phase === "none" || p.loading ? "" : `Started by ${p.starter === U.S.me ? "you" : esc(p.starter)}`;
    const head = U.apptop("Pick", sub) + U.widehead("Pick", sub);
    const side = p.loading || p.phase === "none" ? "" : (p.phase === "filtering" && isStarter()) || p.phase === "nominating" ? fitList() : p.phase === "filtering" ? "" : tablePane();
    if (U.isWide()) {
      return `<main class="screen">${head}<div class="pkgrid"><div class="pkmain scroll"><div class="pkpad">${errorBanner()}${stack()}</div></div>${side ? `<aside class="pkside scroll" aria-label="Beside the Pick">${side}</aside>` : ""}</div></main>`;
    }
    const below = p.phase === "nominating" && !p.peek ? fitList() : "";
    return `<main class="screen">${head}<div class="scroll"><div class="body-pad pkpad">${errorBanner()}${stack()}${below}</div></div></main>`;
  }

  // Tonight's Pick card follows the Pick's stage
  function tonightCard() {
    const p = P();
    if (p.phase === "none") return "";
    const list = p.phase === "nominating" || p.phase === "filtering" ? p.noms.map((n) => cand(n.name, p.f)) : running();
    const titles = { filtering: `${esc(p.starter)} is setting the table`, nominating: `Nominating · ${p.noms.length} of ${MAX}`, wheel: "The Wheel is spinning", vote: "Vote open", picked: "Picked" };
    const total = p.voted.length + p.waiting.length;
    const aside = p.phase === "vote" ? `${p.voted.length} of ${total} voted` : "";
    const go = { filtering: "Open the Pick", nominating: "Nominate", wheel: "Watch", vote: p.sent ? "See the Vote" : "Vote", picked: "See the result" }[p.phase];
    return `<article class="card s-neutral pickcard" aria-labelledby="pk-t">
      <div class="band"><span><span class="kind">Pick ·</span><span class="title" id="pk-t">${titles[p.phase]}</span></span>${aside ? `<span class="aside num">${aside}</span>` : ""}</div>
      <div class="body">${list.length ? `<div class="noms">${list.map((c) => `<span class="nom">${mono(c.g, "xs")}${esc(c.g.name)}</span>`).join("")}</div>` : `<p class="pstat" style="margin:0"><span>${filterLine(p.f)}</span></p>`}
        ${p.phase === "vote" ? `<div class="progress" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < p.voted.length ? "on" : ""}"></i>`).join("")}</div><p class="pstat"><span>${p.sent ? "Your ranking is in" : "Rank your top three"}</span><span>${p.waiting.length ? `Waiting for ${p.waiting.map(esc).join(", ")}` : ""}</span></p>` : ""}</div>
      <div class="foot"><span class="src">${p.phase === "picked" ? "Now Playing for everyone" : `${list.length} nominated`}</span><button class="btn btn-quiet" data-act="nav" data-tab="pick">${go}${Ism("right")}</button></div>
    </article>`;
  }

  // ── The spin ────────────────────────────────────────────────
  let spinTimer = null;
  function playSpin() {
    const p = P();
    if (p.phase !== "wheel" || p.spun) return;
    const arrow = document.querySelector(".wheelcard .arrow");
    if (!arrow) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("cap");
    const to = p.landing * 360;
    clearTimeout(spinTimer);
    if (reduce) { arrow.style.transform = `rotate(${to}deg)`; spinTimer = setTimeout(land, 600); return; }
    // About four turns, fast off the mark, a long slow settle: a cardboard spinner, not a slot machine
    const anim = arrow.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${1440 + to}deg)` }], { duration: 2800, easing: "cubic-bezier(.15,.65,.2,1)", fill: "forwards" });
    anim.onfinish = () => { spinTimer = setTimeout(land, 450); };
  }
  function land() {
    // Land in place: no re-render, so the dimming and the lift play as transitions
    const p = P(), list = running(), win = list[Math.floor(p.landing * list.length)];
    p.spun = true;
    const card = document.querySelector(".wheelcard");
    if (card) {
      card.classList.add("landed");
      card.querySelector("#wh-t").textContent = `Landed on ${win.g.name}`;
      card.querySelectorAll(".legend li")[list.indexOf(win)]?.classList.add("win");
      card.querySelector("[aria-live]").textContent = `The Wheel landed on ${win.g.name}.`;
    }
    spinTimer = setTimeout(() => { if (P().phase === "wheel") finish("wheel"); }, 1100);
  }
  function finish(way) {
    const p = P(), list = running();
    const winner = way === "wheel" ? list[Math.floor(p.landing * list.length)].g.name : p.result.winner;
    U.set({ pk: { ...p, phase: "picked", way, peek: false, replaced: U.S.playing && U.S.playing !== winner ? U.S.playing : null }, playing: winner, inPlay: [] });
  }

  // ── Vote timer ──────────────────────────────────────────────
  let tick = null;
  function syncTimer() {
    clearInterval(tick);
    const p = P();
    if (p.phase !== "vote" || !p.timer || document.documentElement.classList.contains("cap")) return;
    tick = setInterval(() => {
      const q = P(); if (q.phase !== "vote") return clearInterval(tick);
      q.left = Math.max(0, q.left - 1);
      const el = document.querySelector("[data-timer]");
      if (el) el.textContent = `${Math.floor(q.left / 60)}:${String(q.left % 60).padStart(2, "0")}`;
      if (!q.left) { clearInterval(tick); closeVote(); }
    }, 1000);
  }
  function closeVote(by = null) {
    const p = P();
    // Faked count: the other Members' rankings plus yours if sent
    const mine = Object.entries(p.ranks).sort((a, b) => a[1] - b[1]).map(([n]) => n);
    const rankings = [...p.others, ...(p.sent && mine.length ? [[U.S.me, mine]] : [])];
    const pts = new Map(running().map((c) => [c.g.name, 0]));
    rankings.forEach(([, gs]) => gs.forEach((g, i) => pts.set(g, pts.get(g) + [3, 2, 1][i])));
    const table = [...pts].map(([name, points]) => ({ name, points })).sort((a, b) => b.points - a.points);
    const tied = table.filter((t) => t.points === table[0].points);
    const voted = rankings.map(([n]) => n);
    const result = { table, rankings, winner: (tied.find((t) => t.name === p.drawPick) || tied[0]).name, draw: tied.length > 1 ? tied.map((t) => t.name) : null };
    U.set({ pk: { ...p, result, closedBy: by, counting: true, voted, waiting: U.present().map((m) => m.name).filter((n) => !voted.includes(n)) } });
    const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { if (P().phase === "vote") { P().counting = false; finish("vote"); } }, rm ? 600 : 1600);
  }

  // ── Events ──────────────────────────────────────────────────
  function act(a, b) {
    const p = P();
    switch (a) {
      case "pk-start": pset({ ...fresh(), phase: "filtering", starter: U.S.me, draft: { ...fresh().f, players: U.present().length } }); return true;
      case "pk-pl": pset({ draft: { ...p.draft, players: Math.max(1, Math.min(12, p.draft.players + +b.dataset.d)) } }); return true;
      case "pk-f": { const k = b.dataset.k, raw = b.dataset.v, v = raw === "null" ? null : k === "time" ? +raw : raw; pset({ draft: { ...p.draft, [k]: v } }); return true; }
      case "pk-mode": { const v = b.dataset.v, m = p.draft.modes; pset({ draft: { ...p.draft, modes: m.includes(v) ? m.filter((x) => x !== v) : [...m, v] } }); return true; }
      case "pk-setf": pset({ phase: "nominating", f: { ...p.draft } }); return true;
      case "pk-refilter": pset({ phase: "filtering", draft: { ...p.f } }); return true;
      case "pk-loosen": { const l = loosen(p.f); pset({ f: l.to, draft: l.to }); return true; }
      case "pk-nom": if (p.noms.length < MAX) pset({ noms: [...p.noms, { name: b.dataset.g, by: U.S.me }] }); return true;
      case "pk-wd": pset({ noms: p.noms.filter((n) => n.name !== b.dataset.g) }); return true;
      case "pk-spin": pset({ phase: "wheel", way: "wheel", spun: false, suggested: p.noms.length ? [] : fits(p.f).slice(0, 6).map((c) => c.g.name) }); return true;
      case "pk-votepick": pset({ timerPick: true }); return true;
      case "pk-novote": pset({ timerPick: false }); return true;
      case "pk-timer": pset({ timer: +b.dataset.v }); return true;
      case "pk-vote": pset({ phase: "vote", way: "vote", timerPick: false, left: p.timer, ranks: {}, sent: false, voted: [], waiting: U.present().map((m) => m.name), suggested: p.noms.length ? [] : fits(p.f).slice(0, 6).map((c) => c.g.name) }); return true;
      case "pk-rank": {
        const g = b.dataset.g, r = { ...p.ranks }, need = Math.min(3, running().length);
        if (r[g] !== undefined) delete r[g];
        else { const free = [0, 1, 2].slice(0, need).find((i) => !Object.values(r).includes(i)); if (free === undefined) return true; r[g] = free; }
        pset({ ranks: r }); return true;
      }
      case "pk-send": pset({ sent: true, editing: false, voted: p.voted.includes(U.S.me) ? p.voted : [...p.voted, U.S.me], waiting: p.waiting.filter((n) => n !== U.S.me) }); return true;
      case "pk-edit": pset({ editing: true }); return true;
      case "pk-who": pset({ who: !p.who }); return true;
      case "pk-close": closeVote(U.S.me); return true;
      case "pk-peek": pset({ peek: !p.peek }); return true;
      case "pk-done": pset({ ...fresh(), phase: "none" }); return true;
      case "pk-again": pset({ ...fresh(), phase: "filtering", starter: U.S.me, draft: { ...fresh().f, players: U.present().length } }); return true;
      case "pk-retry": pset({ error: false, noms: [...p.noms, { name: "Codenames", by: U.S.me }] }); return true;
    }
    return false;
  }

  // ── Fixtures: every state reachable from the prototype bar ───
  const NOMS = [{ name: "Wingspan", by: "Avi" }, { name: "Heat: Pedal to the Metal", by: "Dana" }, { name: "Just One", by: "Noa" }, { name: "Ticket to Ride", by: "Lior" }];
  const OTHERS = [["Avi", ["Wingspan", "Heat: Pedal to the Metal", "Just One"]], ["Lior", ["Wingspan", "Just One", "Heat: Pedal to the Metal"]], ["Noa", ["Heat: Pedal to the Metal", "Wingspan", "Just One"]]];
  const fresh = () => ({ counting: false, phase: "none", starter: "Dana", f: { players: 5, time: 90, weight: null, modes: [] }, draft: { players: 5, time: 90, weight: null, modes: [] }, noms: [], suggested: [], way: null, landing: 0.31, ranks: {}, sent: false, editing: false, voted: [], waiting: [], others: [], timer: 300, left: 102, timerPick: false, result: null, peek: false, who: false, spun: false, replaced: null, loading: false, error: false, drawPick: null, closedBy: null });
  const nomd = (x = {}) => ({ ...fresh(), phase: "nominating", noms: NOMS, ...x });
  const voting = (x = {}) => nomd({ phase: "vote", way: "vote", voted: ["Avi", "Lior", "Noa"], waiting: ["Dana", "Tamar"], others: OTHERS, ...x });
  const SCREENS = [
    { id: "pick-none", label: "Pick · none open", pk: { ...fresh() } },
    { id: "pick-loading", label: "Pick · loading", pk: { ...fresh(), phase: "nominating", loading: true } },
    { id: "pick-table", label: "1 Set the table (starter)", pk: { ...fresh(), phase: "filtering" } },
    { id: "pick-table-other", label: "1 Set the table (everyone else)", pk: { ...fresh(), phase: "filtering" }, me: "Avi" },
    { id: "pick-nom-empty", label: "2 Nominate · nothing yet", pk: nomd({ noms: [] }) },
    { id: "pick-nom", label: "2 Nominate · 4 of 6", pk: nomd() },
    { id: "pick-nom-other", label: "2 Nominate (everyone else)", pk: nomd(), me: "Avi" },
    { id: "pick-nom-full", label: "2 Nominate · 6 of 6", pk: nomd({ noms: [...NOMS, { name: "Codenames", by: "Tamar" }, { name: "Root", by: "Avi" }] }) },
    { id: "pick-nom-timer", label: "2 Start a Vote · timer", pk: nomd({ timerPick: true }) },
    { id: "pick-nofit", label: "2 Nothing fits", pk: nomd({ noms: [], f: { players: 5, time: 30, weight: "heavy", modes: [] } }) },
    { id: "pick-error", label: "2 Nominate · didn’t send", pk: nomd({ error: true }) },
    { id: "pick-peek", label: "2 Looking back at the table", pk: voting({ peek: true }) },
    { id: "pick-wheel", label: "3 The Wheel · spinning", pk: nomd({ phase: "wheel", way: "wheel" }) },
    { id: "pick-wheel-landed", label: "3 The Wheel · landed", pk: nomd({ phase: "wheel", way: "wheel", spun: true }), still: true },
    { id: "pick-vote", label: "3 Vote · ranking", pk: voting({ ranks: { "Heat: Pedal to the Metal": 0, Wingspan: 1 } }) },
    { id: "pick-vote-sent", label: "3 Vote · sent, waiting", pk: voting({ ranks: { "Heat: Pedal to the Metal": 0, Wingspan: 1, "Ticket to Ride": 2 }, sent: true, voted: ["Avi", "Dana", "Lior", "Noa"], waiting: ["Tamar"], who: true }) },
    { id: "pick-vote-other", label: "3 Vote (everyone else)", pk: voting({ voted: ["Lior", "Noa"], waiting: ["Avi", "Dana", "Tamar"] }), me: "Avi" },
    { id: "pick-picked-wheel", label: "4 Picked · by the Wheel", pk: nomd({ phase: "picked", way: "wheel", replaced: "Root" }), playing: "Heat: Pedal to the Metal" },
    { id: "pick-picked-vote", label: "4 Picked · by the Vote", pk: "vote" },
    { id: "pick-picked-draw", label: "4 Picked · a tie, drawn", pk: "draw" },
  ];
  // Results computed through the same count the Vote uses
  function resolved(kind) {
    const others = kind === "draw" ? [["Avi", ["Wingspan", "Heat: Pedal to the Metal", "Just One"]], ["Lior", ["Heat: Pedal to the Metal", "Wingspan", "Just One"]], ["Noa", ["Just One", "Wingspan", "Heat: Pedal to the Metal"]]] : OTHERS;
    const mine = kind === "draw" ? ["Heat: Pedal to the Metal", "Wingspan", "Just One"] : ["Heat: Pedal to the Metal", "Wingspan", "Ticket to Ride"];
    const rankings = [...others, ["Dana", mine]];
    const pts = new Map(NOMS.map((n) => [n.name, 0]));
    rankings.forEach(([, gs]) => gs.forEach((g, i) => pts.set(g, pts.get(g) + [3, 2, 1][i])));
    const table = [...pts].map(([name, points]) => ({ name, points })).sort((a, b) => b.points - a.points);
    const tied = table.filter((t) => t.points === table[0].points);
    const winner = kind === "draw" ? "Heat: Pedal to the Metal" : tied[0].name;
    return { pk: nomd({ phase: "picked", way: "vote", voted: ["Avi", "Lior", "Noa", "Dana"], waiting: ["Tamar"], closedBy: kind === "draw" ? null : "Dana", replaced: "Root", result: { table, rankings, winner, draw: tied.length > 1 ? tied.map((t) => t.name) : null } }), playing: winner };
  }
  SCREENS.forEach((s) => { if (typeof s.pk === "string") { const r = resolved(s.pk); s.pk = r.pk; s.playing = r.playing; } });

  return { SCREENS, fresh, screen, tonightCard, act, phaseChanged, after: () => { lastPhase = stageKey(); playSpin(); syncTimer(); } };
};
