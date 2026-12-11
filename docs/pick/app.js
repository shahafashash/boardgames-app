// PROTOTYPE: throwaway wiring for Pick (see pick.js) inside the app shell, Tonight and Library.
// Not production code: no server, no persistence; every control changes in-memory state only.
(() => {
  const D = window.DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ── Icons: one 1.8px stroke on a 24px grid (same set as the Game sections prototype) ──
  const P = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
    home: '<path d="M4 11l8-6.5 8 6.5v9H4z"/><path d="M10 20v-5h4v5"/>',
    library: '<rect x="4" y="4" width="6" height="16" rx="1.5"/><rect x="14" y="4" width="6" height="16" rx="1.5"/>',
    wheel: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l7 4.5M12 12l-7 4.5"/>',
    ask: '<path d="M5 5h14v10H10l-5 4z"/><path d="M10 9.5a2 2 0 1 1 2.6 1.9c-.4.1-.6.5-.6.9"/>',
    rules: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M9 8h6M9 11.5h4"/>',
    about: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
    play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
    users: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.7-3 3-4.5 5.5-4.5s4.8 1.5 5.5 4.5"/><circle cx="16.5" cy="8" r="2.5"/><path d="M16 13.2c2.2 0 4 1.2 4.6 3.8"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    swap: '<path d="M7 4L4 7l3 3M4 7h12M17 20l3-3-3-3M20 17H8"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>',
  };
  const I = (n, cls = "") => `<svg class="i ${cls}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const Ism = (n) => I(n).replace('width="24" height="24"', 'width="18" height="18"');

  const game = (name) => D.games.find((g) => g.name === name);
  const mono = (g, cls = "") => `<span class="mono ${cls}" style="--h:var(--g-${g.hue})" aria-hidden="true">${g.mono}</span>`;
  const STATUS = { ready: ["ready", "Ready"], review: ["review", "Needs review"], none: ["none", "No Rulebook"] };
  const status = (s) => `<span class="status ${STATUS[s][0]}">${STATUS[s][1]}</span>`;
  const initials = (n) => n.slice(0, 2).toUpperCase();

  // ── State (in the URL hash, so every screen is linkable) ───────
  const SCREENS = [
    { id: "arrive", label: "Who are you?", set: { me: null } },
    { id: "arrive-new", label: "Who are you? · I’m new", set: { me: null, newName: true } },
    { id: "tonight", label: "Tonight", set: {} },
    { id: "tonight-quiet", label: "Tonight · nothing playing, no Pick", set: { playing: null, pick: false } },
    { id: "menu", label: "Your name chip · menu open", set: { menu: true } },
    { id: "rename", label: "Your name · Rename", set: { menu: false, dialog: "rename" } },
    { id: "removeme", label: "Your name · Remove me", set: { menu: false, dialog: "removeme" } },
    { id: "library", label: "Library · A–Z index", set: { tab: "library" } },
    { id: "library-fits", label: "Library · fits the 5 of you", set: { tab: "library", fits: true, hour: true } },
    { id: "library-find", label: "Library · finding by name", set: { tab: "library", query: "sp" } },
    { id: "library-nomatch", label: "Library · a match hidden by filters", set: { tab: "library", query: "twilight", fits: true, hour: true } },
    { id: "library-unknown", label: "Library · not in the Library", set: { tab: "library", query: "Carcassonne" } },
    { id: "library-empty", label: "Library · no Games yet", set: { tab: "library", emptyLib: true } },
    { id: "game", label: "A Game · We’re playing this", set: { tab: "library", open: "Wingspan" } },
    { id: "set-playing", label: "A Game · set Now Playing", set: { tab: "library", open: "Wingspan", dialog: "play" } },
    { id: "game-playing", label: "A Game · already Now Playing", set: { tab: "library", open: "Root" } },
    { id: "game-wide", label: "A Game · opened (header and panes on wide)", set: { tab: "library", open: "Wingspan", gameView: true } },
  ];
  const BASE = { pk: null, me: "Dana", tab: "tonight", playing: "Root", inPlay: ["Riverfolk"], pick: true, menu: false, dialog: null, newName: false, query: "", fits: false, hour: false, ready: false, open: null, gameView: false, emptyLib: false, members: D.members.map((m) => ({ ...m })) };
  let S = { ...BASE, screen: "tonight" };
  let theme = "system";
  const wideMQ = matchMedia("(min-width:900px)");
  const isWide = () => wideMQ.matches;

  function go(id, push = true) {
    const sc = SCREENS.find((s) => s.id === id) || SCREENS.find((s) => s.id === "pick-nom");
    S = { ...BASE, members: D.members.map((m) => ({ ...m })), inPlay: [...BASE.inPlay], ...sc.set, screen: sc.id };
    S.pk = structuredClone(S.pk);
    // On wide screens a Game opens inside the Library's right pane; default to the first Ready Game there
    if (S.tab === "library" && !S.open && isWide() && !S.emptyLib) S.open = "Wingspan";
    if (push) writeHash();
    render(true);
  }
  function writeHash() {
    const h = new URLSearchParams({ s: S.screen, theme });
    if (document.documentElement.classList.contains("cap")) h.set("cap", "1");
    history.replaceState(null, "", "#" + h);
  }
  function readHash() {
    // State comes from the hash; the query string works too (the Figma capture script owns the hash)
    const h = new URLSearchParams(location.hash.slice(1));
    new URLSearchParams(location.search).forEach((v, k) => { if (!h.has(k)) h.set(k, v); });
    if (h.get("cap")) document.documentElement.classList.add("cap");
    theme = ["light", "dark"].includes(h.get("theme")) ? h.get("theme") : "system";
    applyTheme();
    go(h.get("s") || "pick-nom", false);
  }
  function applyTheme() {
    const t = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
    document.documentElement.dataset.theme = t;
  }
  const set = (patch) => { S = { ...S, ...patch }; render(); };
  const present = () => S.members.filter((m) => m.present);

  // ── Chrome ─────────────────────────────────────────────────────
  function navItems() {
    return [["tonight", "home", "Tonight"], ["library", "library", "Library"], ["pick", "wheel", "Pick"]]
      .map(([id, ic, l]) => `<a class="navitem${id === "pick" ? " pick" : ""}" href="#" data-act="nav" data-tab="${id}"${S.tab === id && !(id === "library" && S.open && S.open === S.playing && (!isWide() || S.gameView)) ? ' aria-current="page"' : ""}>${I(ic)}<span class="lbl">${l}</span></a>`).join("");
  }
  function nowItem(inRail) {
    if (!S.playing) return "";
    const g = game(S.playing);
    const cur = S.open === S.playing && (!isWide() || S.gameView);
    return `<a class="navitem" href="#" data-act="${isWide() ? "opengame" : "open"}" data-game="${esc(g.name)}"${cur ? ' aria-current="page"' : ""}>${mono(g, "xs")}<span class="lbl">${inRail ? "" : '<span class="live" aria-hidden="true"></span>'}${esc(g.name)}</span><span class="vh">, Now Playing</span></a>`;
  }
  function chip(where) {
    const open = S.menu && where === (isWide() ? "rail" : "top");
    return `<div class="chipwrap"><button class="namechip" data-act="menu" aria-haspopup="menu" aria-expanded="${open}"><span class="av">${initials(S.me)}</span><span class="nm">${esc(S.me)}</span>${Ism("chev")}</button>${open ? menu() : ""}</div>`;
  }
  function menu() {
    return `<div class="menu" role="menu" aria-label="${esc(S.me)}">
      <div class="who"><span class="av">${initials(S.me)}</span><span><b>${esc(S.me)}</b><small>Here tonight · on this phone</small></span></div>
      <hr>
      <button role="menuitem" data-act="rename">${Ism("pencil")}<span>Rename<small>Change how your name reads</small></span></button>
      <button role="menuitem" data-act="notme">${Ism("swap")}<span>Not me<small>Pick another name on this phone</small></span></button>
      <hr>
      <button role="menuitem" class="danger" data-act="removeme">${Ism("trash")}<span>Remove me…<small>Leave the Members for good</small></span></button>
    </div>`;
  }
  function rail() {
    return `<nav class="rail" aria-label="Game night">
      <div class="brand">Game Night</div>${navItems()}
      ${S.playing ? `<div class="sep"></div><div class="now"><span class="live" style="width:7px;height:7px;border-radius:50%;background:var(--on-table);display:inline-block"></span><span class="lbl">Now playing</span></div>${nowItem(true)}` : ""}
      <div class="foot">${chip("rail")}</div>
    </nav>`;
  }
  function bottombar() {
    return `<nav class="bottombar${S.playing ? "" : " three"}" aria-label="Game night">${navItems()}${nowItem(false)}</nav>`;
  }
  const apptop = (title, sub = "", count = "") => `<header class="apptop phone-only"><div><h1>${title}${count ? `<span class="count">${count}</span>` : ""}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${chip("top")}</header>`;
  const widehead = (title, sub = "", count = "", right = "") => `<header class="widehead wide-only"><div><h1>${title}${count ? `<span class="count">${count}</span>` : ""}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${right}</header>`;

  // ── Pick (pick.js): one card per stage ────────────────────────
  const PK = window.makePick({ esc, I, Ism, mono, game, apptop, widehead, present: () => present(), isWide, get S() { return S; }, set: (p) => set(p) });
  BASE.pk = PK.SCREENS.find((s) => s.id === "pick-vote").pk;
  SCREENS.find((s) => s.id === "tonight-quiet").set.pk = PK.fresh();
  SCREENS.unshift(...PK.SCREENS.map((s) => ({ id: s.id, label: s.label, set: { tab: "pick", pk: s.pk, ...(s.me ? { me: s.me } : {}), ...(s.playing ? { playing: s.playing, inPlay: [] } : {}) } })));

  // ── Who are you? ───────────────────────────────────────────────
  function arrive() {
    const tabs = S.members.map((m) => `<li><button class="nametab" data-act="iam" data-name="${esc(m.name)}"><b>${esc(m.name)}</b><small>${m.present ? '<i aria-hidden="true"></i>Here tonight' : "Not here yet"}</small></button></li>`).join("");
    const newTab = S.newName
      ? `<li class="newcard"><form class="card s-neutral is-dealt" data-form="join"><div class="band"><span><span class="kind">New ·</span><span class="title">Join the group</span></span></div>
          <div class="body"><div class="field"><label for="newname">Your name</label><div class="row"><input class="input" id="newname" autocomplete="given-name" maxlength="24" placeholder="The name your friends use" required autofocus><button class="btn btn-primary">Join</button></div><span class="hint">It’s how the group sees your Questions and your Votes. You can rename yourself later.</span></div></div></form></li>`
      : `<li><button class="nametab new" data-act="new"><span class="initial">${Ism("plus")}</span><b>I’m new</b><small>Add your name</small></button></li>`;
    return `<main class="arrive"><div class="col">
      <p class="brand"><span class="dot">${I("dice")}</span>Game Night · ${D.night}</p>
      <h1>Who are you?</h1>
      <p class="lead">Tap your name. This phone remembers you for the rest of the night.</p>
      <ul class="names">${tabs}${newTab}</ul>
      <p class="foot">No passwords: anyone can pick any name, so pick your own. ${present().length} of the group ${present().length === 1 ? "is" : "are"} here so far.</p>
    </div></main>`;
  }

  // ── Tonight ────────────────────────────────────────────────────
  function nowPlayingCard() {
    if (!S.playing) {
      return `<section class="empty quiet" aria-labelledby="np-none">
        <div class="slot" aria-hidden="true"><i></i><i></i><i></i></div>
        <h3 id="np-none">Nothing on the table yet</h3>
        <p>Start a Pick to choose together, or open a Game in the Library and tap “We’re playing this”.</p>
        <div class="acts"><button class="btn btn-secondary" data-act="nav" data-tab="pick">${Ism("wheel")}Start a Pick</button><button class="btn btn-quiet" data-act="nav" data-tab="library">${Ism("library")}Open the Library</button></div>
      </section>`;
    }
    const g = game(S.playing);
    const toggles = g.expansions.map((x) => {
      const ok = x.status === "ready";
      const on = S.inPlay.includes(x.name);
      return `<button class="xtoggle" aria-pressed="${on}" data-act="xp" data-x="${esc(x.name)}"${ok ? "" : ` disabled title="${x.status === "review" ? "Its Rulebook is still in review" : "No Rulebook yet"}"`}>${on ? Ism("check") : ""}${esc(x.name)}</button>`;
    }).join("");
    const notReady = g.expansions.filter((x) => x.status !== "ready").length;
    return `<article class="card s-neutral np" aria-labelledby="np-name">
      <div class="band"><span><span class="kind">Now playing ·</span><span class="verdict" id="np-name">${esc(g.name)}</span></span></div>
      <div class="body">
        <div class="who-row">${mono(g, "lg")}<div><p class="with">${S.inPlay.length ? `with ${S.inPlay.map(esc).join(", ")}` : "Base game only"} · ${g.min}–${g.max} players</p></div></div>
        ${g.expansions.length ? `<div class="inplay"><span class="lab">In play</span>${toggles}</div>${notReady ? `<p class="note">${notReady} Expansion${notReady > 1 ? "s" : ""} can’t be in play until ${notReady > 1 ? "their Rulebooks are" : "its Rulebook is"} ready.</p>` : ""}` : ""}
      </div>
      <div class="acts"><button class="btn btn-primary" data-act="${isWide() ? "opengame" : "open"}" data-game="${esc(g.name)}">${Ism("ask")}Open ${esc(g.name)}</button><button class="btn btn-secondary" data-act="done">Done playing</button></div>
    </article>`;
  }
  function pickCard() {
    return PK.tonightCard();
    if (!S.pick) return "";
    const p = D.pick, n = present().length;
    const bars = Array.from({ length: n }, (_, i) => `<i class="${i < p.voted ? "on" : ""}"></i>`).join("");
    return `<article class="card s-neutral pickcard" aria-labelledby="pk-t">
      <div class="band"><span><span class="kind">Pick ·</span><span class="title" id="pk-t">Vote open</span></span><span class="aside num">${p.voted} of ${n} voted</span></div>
      <div class="body">
        <div class="noms">${p.nominated.map((nm) => `<span class="nom">${mono(game(nm), "xs")}${esc(nm)}</span>`).join("")}</div>
        <div class="progress" aria-hidden="true">${bars}</div>
        <p class="pstat"><span>Rank your top three</span><span>Tamar and Noa haven’t voted</span></p>
      </div>
      <div class="foot"><span class="src">${p.nominated.length} nominated</span><button class="btn btn-quiet" data-act="nav" data-tab="pick">Vote${Ism("right")}</button></div>
    </article>`;
  }
  function hereRow() {
    const here = present(), away = S.members.filter((m) => !m.present);
    const n = here.length, fit = D.games.filter((g) => g.min <= n && n <= g.max).length;
    return `<section class="hererow" aria-labelledby="here-h">
      <div class="who"><h2 id="here-h">Here tonight <span class="num">${n}</span></h2>
        <p>${here.map((m) => m.name === S.me ? `<b>${esc(m.name)}</b>` : esc(m.name)).join(", ")}${away.length ? `<span class="away"> · not yet: ${away.map((m) => esc(m.name)).join(", ")}</span>` : ""}</p></div>
      <button class="fitbtn" data-act="fits"><span class="big num">${fit}</span><span>Games fit ${n}</span>${Ism("right")}</button>
    </section>`;
  }
  function hereBlock() {
    const here = present(), away = S.members.filter((m) => !m.present);
    return `<section aria-labelledby="here-h"><h2 class="sec-h" id="here-h">Here tonight <small class="num">${here.length} of ${S.members.length}</small></h2>
      <ul class="here">${here.map((m) => `<li class="${m.name === S.me ? "me" : ""}"><span class="av sm">${initials(m.name)}</span>${esc(m.name)}${m.name === S.me ? '<span class="vh"> (you)</span>' : ""}</li>`).join("")}</ul>
      ${away.length ? `<p class="away">Not here yet: ${away.map((m) => esc(m.name)).join(", ")}</p>` : ""}</section>`;
  }
  function fitRow() {
    const n = present().length;
    const fit = D.games.filter((g) => g.min <= n && n <= g.max).length;
    return `<button class="fitrow" data-act="fits"><span class="big">${fit}</span><span class="t"><b>Games fit the ${n} of you</b><span>Open the Library filtered to ${n} players</span></span>${I("right")}</button>`;
  }
  function tonight() {
    const head = apptop("Tonight", D.night) + widehead("Tonight", D.night);
    return `<main class="screen">${head}<div class="scroll"><div class="body-pad"><div class="tonight-grid">
      <div class="side">${nowPlayingCard()}${hereRow()}</div>
      <div class="side">${pickCard()}</div>
    </div></div></div></main>`;
  }

  // ── Library ────────────────────────────────────────────────────
  function filtered() {
    if (S.emptyLib) return [];
    const n = present().length, q = S.query.trim().toLowerCase();
    return D.games.filter((g) =>
      (!q || g.name.toLowerCase().includes(q)) &&
      (!S.fits || (g.min <= n && n <= g.max)) &&
      (!S.hour || g.maxMin <= 60) &&
      (!S.ready || g.status === "ready"));
  }
  function highlight(text) {
    const q = S.query.trim();
    if (!q) return esc(text);
    return esc(text).replace(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i"), "<mark>$1</mark>");
  }
  function reasons(g, n) {
    const r = [];
    if (S.fits && !(g.min <= n && n <= g.max)) r.push(`takes ${g.min}–${g.max} players`);
    if (S.hour && g.maxMin > 60) r.push(`runs ${g.time} min`);
    if (S.ready && g.status !== "ready") r.push(g.status === "review" ? "has its Rulebook in review" : "has no Rulebook yet");
    return `It ${r.join(" and ")}.`;
  }
  function gameRow(g) {
    const playing = S.playing === g.name;
    const x = g.expansions.length;
    return `<li><button class="grow" data-act="open" data-game="${esc(g.name)}" aria-current="${isWide() && S.open === g.name}">
      ${mono(g)}
      <span style="min-width:0"><span class="t"><span>${highlight(g.name)}</span>${playing ? '<span class="playing-dot"><i aria-hidden="true"></i>Now Playing</span>' : ""}</span>
      <span class="m"><b>${g.min === g.max ? g.min : `${g.min}–${g.max}`}</b> players · <b>${g.time}</b> min${x ? ` · ${x} Expansion${x > 1 ? "s" : ""}` : ""}</span></span>
      ${status(g.status)}</button></li>`;
  }
  function library() {
    const list = filtered();
    const n = present().length;
    const total = S.emptyLib ? 0 : D.games.length;
    const narrowed = S.fits || S.hour || S.ready || S.query.trim();
    const count = total ? (narrowed ? `${list.length} of ${total}` : `${total} Games`) : "";
    const letters = [...new Set(list.map((g) => g.letter))];
    const groups = letters.map((L) => `<section id="L-${L}" data-letter="${L}"><h2 class="lh">${L}<small class="num">${list.filter((g) => g.letter === L).length}</small></h2><ul>${list.filter((g) => g.letter === L).map(gameRow).join("")}</ul></section>`).join("");
    const filtersOn = S.fits || S.hour || S.ready || S.query.trim();
    const shown = filtersOn ? `<p class="vh" aria-live="polite">${list.length} of ${total} Games</p>` : "";
    let body;
    if (S.emptyLib) {
      body = `<div class="empty libempty"><div class="slot" aria-hidden="true"><i></i><i></i><i></i></div><h3>No Games yet</h3><p>The Library holds the Games the group owns. Add the first one; its Rulebook can come later.</p><div class="acts"><span class="s-neutral"><button class="btn btn-primary" data-act="noop">${Ism("plus")}Add a Game</button></span></div></div>`;
    } else if (!list.length) {
      const q = S.query.trim().toLowerCase();
      const hidden = q ? D.games.filter((g) => g.name.toLowerCase().includes(q)) : [];
      const why = [S.fits && `${n} players`, S.hour && "under an hour", S.ready && "a ready Rulebook"].filter(Boolean);
      const whyText = why.length > 1 ? why.slice(0, -1).join(", ") + " and " + why.at(-1) : why[0];
      if (hidden.length) body = `<div class="empty libempty"><h3>${hidden.length === 1 ? `${esc(hidden[0].name)} is` : `${hidden.length} Games are`} hidden by the filters</h3><p>${hidden.length === 1 ? reasons(hidden[0], n) : `They don’t match ${whyText}.`}</p><div class="acts"><button class="btn btn-secondary" data-act="clearf">Clear filters</button></div></div>`;
      else if (q) body = `<div class="empty libempty"><h3>No Game named “${esc(S.query.trim())}”</h3><p>Not in the Library yet? Add it, and the group can use it from tonight.</p><div class="acts"><button class="btn btn-secondary" data-act="noop">${Ism("plus")}Add “${esc(S.query.trim())}”</button></div></div>`;
      else body = `<div class="empty libempty"><h3>No Game matches ${whyText}</h3><p>Loosen a filter to see more of the Library.</p><div class="acts"><button class="btn btn-secondary" data-act="clearf">Clear filters</button></div></div>`;
    } else {
      body = groups + `<p class="libfoot">For the Host: <a href="#" data-act="noop">download answers flagged as wrong</a> as draft rows for the Question test set.</p>`;
    }
    const letterRail = S.emptyLib || !list.length ? "" : `<div class="letters" role="slider" tabindex="0" aria-label="Jump to letter" aria-valuemin="0" aria-valuemax="${letters.length - 1}" aria-valuenow="0" aria-valuetext="${letters[0]}">${letters.map((L) => `<button tabindex="-1" aria-hidden="true" data-act="jump" data-l="${L}">${L}</button>`).join("")}</div><div class="bigletter" aria-hidden="true">A</div>`;
    const tools = S.emptyLib ? "" : `<div class="libtools"><div class="search">${Ism("search")}<label class="vh" for="find">Find a Game</label><input class="input" id="find" type="search" placeholder="Find a Game" value="${esc(S.query)}" autocomplete="off"></div><button class="btn btn-secondary btn-add" data-act="noop" aria-label="Add a Game">${Ism("plus")}<span class="wide-only">Add a Game</span></button></div>
      <div class="filters" role="group" aria-label="Filters">
        <button class="fchip" aria-pressed="${S.fits}" data-act="f" data-f="fits">${Ism("users")}Fits <span class="n">${n}</span></button>
        <button class="fchip" aria-pressed="${S.hour}" data-act="f" data-f="hour">${Ism("clock")}Under an hour</button>
        <button class="fchip" aria-pressed="${S.ready}" data-act="f" data-f="ready">${Ism("book")}Rulebook ready</button>
      </div>${shown}`;
    const left = `${apptop("Library", "", count)}${widehead("Library", "", count)}${tools}<div class="index-wrap"><div class="index" id="index">${body}</div>${letterRail}</div>`;
    if (!isWide()) return `<main class="screen">${left}</main>`;
    return `<main class="screen"><div class="split"><section class="pane-left" aria-label="Library">${left}</section><section class="pane-right" aria-label="${S.open ? esc(S.open) : "Game"}">${S.open ? gameCard(game(S.open)) : `<div class="empty hint-empty"><h3>Open a Game</h3><p>Its details, Expansions and Rulebook show here, with “We’re playing this”.</p></div>`}</section></div></main>`;
  }

  // A Game, as the Library's right pane shows it on wide screens
  function gameCard(g, dealt = true, lead = true) {
    const playing = S.playing === g.name;
    const facts = [["Players", g.min === g.max ? `${g.min}` : `${g.min}–${g.max}`], ["Best with", `${g.best}`], ["Play time", `${g.time} min`], ["Complexity", `${g.cx.toFixed(1)} / 5`]];
    return `<article class="card s-neutral gcard${dealt ? " is-dealt" : ""}" aria-labelledby="gc-name">
      <div class="band"><span><span class="kind">About ·</span><span class="title">${esc(g.name)}</span></span></div>
      <div class="body">
        ${lead ? `<div class="lead">${mono(g, "lg")}<div><h2 id="gc-name">${esc(g.name)}</h2><p>${g.expansions.length ? `${g.expansions.length} Expansion${g.expansions.length > 1 ? "s" : ""}` : "No Expansions"} · Rulebook ${STATUS[g.status][1].toLowerCase()}</p></div></div>` : ""}
        ${playing ? `<div class="nowstrip"><span class="t"><b>Now Playing</b>${S.inPlay.length ? `with ${S.inPlay.map(esc).join(", ")}` : "Base game only"}, for everyone tonight</span><button class="btn btn-secondary" data-act="done">Done playing</button></div>` : ""}
        <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
        ${g.expansions.length ? `<h3 class="sub">Expansions</h3><ul class="xl">${g.expansions.map((x) => `<li>${esc(x.name)}${status(x.status)}</li>`).join("")}</ul>` : ""}
      </div>
      <div class="acts"><button class="btn btn-primary" data-act="opengame" data-game="${esc(g.name)}">${Ism(g.status === "ready" ? "ask" : "about")}Open ${esc(g.name)}</button>${playing ? "" : `<button class="btn btn-secondary" data-act="play" data-game="${esc(g.name)}">${Ism("play")}We’re playing this</button>`}</div>
    </article>`;
  }

  // A Game on the phone: the Game header carries "We're playing this"
  function gamePhone(g) {
    const playing = S.playing === g.name;
    const line = playing
      ? `<p class="playing"><span class="live" aria-hidden="true"></span>Now playing${S.inPlay.length ? ` with <b>${S.inPlay.map(esc).join(", ")}</b>` : ""}</p>`
      : `<button class="playbtn" data-act="play" data-game="${esc(g.name)}">${I("play")}We’re playing this</button>`;
    const tabs = [["ask", "s-ask", "Ask"], ["rules", "s-rules", "Rules"], ["about", "s-neutral", "About"]]
      .map(([id, cls, l]) => `<button class="tab ${cls}" role="tab" aria-selected="${id === "about"}" data-act="noop"><i>${Ism(id)}</i>${l}</button>`).join("");
    return `<main class="screen">
      <div class="topbar"><button class="iconbtn" data-act="back" aria-label="Back to Library">${I("back")}</button>${chip("top")}</div>
      <header class="ghead">${mono(g, "lg")}<div><h1>${esc(g.name)}</h1>${line}</div></header>
      <div class="sectabs"><div class="tabs" role="tablist" aria-label="${esc(g.name)}">${tabs}</div><div class="tabs-edge" style="--edge:var(--on-table-muted)"></div></div>
      <div class="scroll"><div class="body-pad">${gameCard(g, false, false).replace(/<div class="acts">[\s\S]*?<\/div>\s*<\/article>/, "</article>")}</div></div>
    </main>`;
  }

  // A Game on wide screens: the Game header over two panes (About left, Rules right)
  function gameWide(g) {
    const playing = S.playing === g.name;
    const line = playing
      ? `<p class="playing"><span class="live" aria-hidden="true"></span>Now playing${S.inPlay.length ? ` with <b>${S.inPlay.map(esc).join(", ")}</b>` : ""}</p>`
      : `<button class="playbtn" data-act="play" data-game="${esc(g.name)}">${I("play")}We’re playing this</button>`;
    const tabs = [["ask", "s-ask", "Ask"], ["about", "s-neutral", "About"]]
      .map(([id, cls, l]) => `<button class="tab ${cls}" role="tab" aria-selected="${id === "about"}" data-act="noop"><i>${Ism(id)}</i>${l}</button>`).join("");
    const card = gameCard(g, false, false).replace(/<div class="acts">[\s\S]*?<\/div>\s*<\/article>/, "</article>");
    return `<main class="screen"><div class="split game">
      <section class="pane-left" aria-label="${esc(g.name)}">
        <header class="ghead">${mono(g, "lg")}<div><h1>${esc(g.name)}</h1>${line}</div></header>
        <div class="sectabs"><div class="tabs" role="tablist" aria-label="${esc(g.name)}">${tabs}</div><div class="tabs-edge" style="--edge:var(--on-table-muted)"></div></div>
        <div class="scroll"><div class="body-pad">${card}</div></div>
      </section>
      <section class="pane-right" aria-label="Rules">
        <div class="rhead s-rules"><div class="tabs"><span class="tab" aria-selected="true"><i>${Ism("rules")}</i>Rules</span></div></div><div class="tabs-edge" style="--edge:var(--rules)"></div>
        <div class="empty" style="margin-top:var(--s-6)"><h3>Rules open here</h3><p>Search, the outline and the printed page, as in the Game sections prototype. Ask and About take the left pane.</p></div>
      </section></div></main>`;
  }

  // ── Set Now Playing ────────────────────────────────────────────
  function playDialog(name) {
    const g = game(name);
    const replacing = S.playing && S.playing !== name ? game(S.playing) : null;
    const xs = g.expansions.map((x) => {
      const ok = x.status === "ready";
      return `<button type="button" class="xtoggle" aria-pressed="${ok}" data-act="dx"${ok ? "" : ` disabled title="No Rulebook yet"`}>${ok ? Ism("check") : ""}${esc(x.name)}</button>`;
    }).join("");
    $("#play-form").innerHTML = `
      <div class="band"><span><span class="kind">Now Playing ·</span><span class="title" id="dlg-play-t">${esc(g.name)}</span></span></div>
      <div class="body">
        <p class="dlg-p">Everyone’s Tonight and Now Playing tab switch to ${esc(g.name)}, and its Questions default to the Expansions in play.</p>
        ${g.expansions.length ? `<p class="lab">Expansions in play<small>Only Expansions with a ready Rulebook can be in play.</small></p><div class="xrow">${xs}</div>` : ""}
        ${replacing ? `<div class="banner s-neutral">${I("info")}<span>This replaces <b>${esc(replacing.name)}</b>${S.inPlay.length ? ` with ${S.inPlay.map(esc).join(", ")}` : ""}.</span></div>` : ""}
      </div>
      <div class="actions"><button class="btn btn-secondary" value="cancel" formnovalidate>Cancel</button><button class="btn btn-primary" value="play">We’re playing ${esc(g.name)}</button></div>`;
    $("#play-form").dataset.game = name;
    const d = $("#dlg-play");
    if (!d.open) d.showModal();
  }

  // ── Render ─────────────────────────────────────────────────────
  function render() {
    const app = $("#app");
    let html;
    if (!S.me) html = arrive();
    else {
      let main;
      if (S.tab === "library" && S.open && !isWide()) main = gamePhone(game(S.open));
      else if (S.tab === "library" && S.open && S.gameView) main = gameWide(game(S.open));
      else if (S.tab === "library") main = library();
      else if (S.tab === "pick") main = PK.screen();
      else main = tonight();
      html = isWide() ? rail() + main : main + bottombar();
    }
    const keepScroll = $("#index")?.scrollTop;
    // Within one Pick stage a tap keeps your place: scroll positions and focus survive the re-render
    const keep = S.tab === "pick" && !PK.phaseChanged() ? [".pkmain", ".pkside", ".screen>.scroll"].map((q) => [q, $(q)?.scrollTop || 0]) : null;
    const ae = document.activeElement;
    const fsel = keep && ae?.dataset?.act ? `[data-act="${ae.dataset.act}"]` + ["g", "v", "k", "d"].map((k) => (ae.dataset[k] !== undefined ? `[data-${k}="${CSS.escape(ae.dataset[k])}"]` : "")).join("") : null;
    app.innerHTML = html;
    if (keep) { keep.forEach(([q, t]) => { if ($(q)) $(q).scrollTop = t; }); if (fsel) $(fsel)?.focus({ preventScroll: true }); }
    if (keepScroll && $("#index")) $("#index").scrollTop = keepScroll;
    $("#proto-select").value = S.screen;
    $$("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === theme)));
    if (S.dialog === "rename" && !$("#dlg-rename").open) $("#dlg-rename").showModal();
    if (S.dialog === "removeme" && !$("#dlg-removeme").open) $("#dlg-removeme").showModal();
    if (S.dialog === "play" && S.open) playDialog(S.open);
    syncLetter();
    PK.after();
  }

  // ── The letter rail: tap or drag to thumb the index ────────────
  function syncLetter() {
    const idx = $("#index"), rail = $(".letters");
    if (!idx || !rail) return;
    const secs = [...idx.querySelectorAll("section[data-letter]")];
    const top = idx.getBoundingClientRect().top;
    let cur = secs[0]?.dataset.letter;
    for (const s of secs) if (s.getBoundingClientRect().top - top <= 8) cur = s.dataset.letter;
    const btns = [...rail.querySelectorAll("button")];
    btns.forEach((b) => b.setAttribute("aria-current", String(b.dataset.l === cur)));
    rail.setAttribute("aria-valuenow", String(Math.max(0, btns.findIndex((b) => b.dataset.l === cur))));
    rail.setAttribute("aria-valuetext", cur || "");
    const big = $(".bigletter"); if (big) big.textContent = cur || "";
  }
  function jump(L) {
    const idx = $("#index"), sec = $(`#L-${L}`);
    if (!idx || !sec) return;
    idx.scrollTop = sec.offsetTop - idx.offsetTop;
    syncLetter();
  }
  let dragging = false;
  function letterAt(y) {
    const rail = $(".letters");
    const btns = [...rail.querySelectorAll("button")];
    const r = rail.getBoundingClientRect();
    const i = Math.max(0, Math.min(btns.length - 1, Math.floor(((y - r.top) / r.height) * btns.length)));
    // Snap to the nearest letter that has Games
    for (let d = 0; d < btns.length; d++) {
      for (const j of [i - d, i + d]) if (btns[j] && !btns[j].disabled) return btns[j].dataset.l;
    }
  }
  document.addEventListener("pointerdown", (e) => {
    const rail = e.target.closest(".letters");
    if (!rail) return;
    dragging = true; rail.classList.add("dragging"); rail.setPointerCapture(e.pointerId);
    const L = letterAt(e.clientY); if (L) jump(L);
    e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => { if (dragging) { const L = letterAt(e.clientY); if (L) jump(L); } });
  document.addEventListener("pointerup", () => { if (dragging) { dragging = false; $(".letters")?.classList.remove("dragging"); } });
  document.addEventListener("scroll", (e) => { if (e.target.id === "index") syncLetter(); }, true);

  // ── Events ─────────────────────────────────────────────────────
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) { if (S.menu && !e.target.closest(".menu")) set({ menu: false }); return; }
    const act = b.dataset.act;
    if (b.tagName === "A") e.preventDefault();
    switch (act) {
      case "nav": set({ tab: b.dataset.tab, open: b.dataset.tab === "library" && isWide() ? (S.open || "Wingspan") : null, gameView: false, menu: false }); break;
      case "open":
        if (b.closest(".navitem") || b.closest(".np")) set({ tab: "library", open: b.dataset.game, menu: false });
        else set({ open: b.dataset.game, gameView: false });
        if (isWide()) $(".pane-right")?.scrollTo(0, 0);
        break;
      case "back": set({ open: null }); break;
      case "opengame": set({ tab: "library", open: b.dataset.game, gameView: true, menu: false }); break;
      case "menu": set({ menu: !S.menu }); break;
      case "rename": set({ menu: false, dialog: "rename" }); break;
      case "removeme": set({ menu: false, dialog: "removeme" }); break;
      case "notme": set({ menu: false, me: null }); break;
      case "iam": S.members.find((m) => m.name === b.dataset.name).present = true; set({ me: b.dataset.name, tab: "tonight", newName: false }); break;
      case "new": set({ newName: true }); $("#newname")?.focus(); break;
      case "xp": set({ inPlay: S.inPlay.includes(b.dataset.x) ? S.inPlay.filter((x) => x !== b.dataset.x) : [...S.inPlay, b.dataset.x] }); break;
      case "dx": { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.innerHTML = (on ? Ism("check") : "") + b.textContent; break; }
      case "done": set({ playing: null, inPlay: [] }); break;
      case "play": S.dialog = "play"; playDialog(b.dataset.game); break;
      case "fits": set({ tab: "library", fits: true, open: isWide() ? (S.open || "Wingspan") : null }); break;
      case "f": set({ [b.dataset.f]: !S[b.dataset.f] }); break;
      case "clearf": set({ fits: false, hour: false, ready: false }); break;
      case "jump": jump(b.dataset.l); break;
      default: if (act.startsWith("pk-")) PK.act(act, b);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && S.menu) { set({ menu: false }); $(".namechip")?.focus(); }
    const rail = e.target.closest?.(".letters");
    if (rail && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      e.preventDefault(); e.stopPropagation();
      const ls = [...rail.querySelectorAll("button")].map((b) => b.dataset.l);
      let i = +rail.getAttribute("aria-valuenow");
      i = e.key === "Home" ? 0 : e.key === "End" ? ls.length - 1 : i + (["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1);
      jump(ls[Math.max(0, Math.min(ls.length - 1, i))]);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "find") {
      const pos = e.target.selectionStart;
      S.query = e.target.value; render();
      const i = $("#find"); i.focus(); i.setSelectionRange(pos, pos);
    }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.dataset.form === "join") {
      e.preventDefault();
      const name = $("#newname").value.trim();
      if (!name) return;
      S.members.push({ name, present: true });
      set({ me: name, tab: "tonight", newName: false });
    }
  });
  $("#dlg-rename").addEventListener("close", (e) => {
    const v = $("#rename-in").value.trim();
    if (e.target.returnValue === "save" && v) { S.members.find((m) => m.name === S.me).name = v; S.me = v; }
    S.dialog = null; render(); $(".namechip")?.focus();
  });
  $("#dlg-removeme").addEventListener("close", (e) => {
    if (e.target.returnValue === "remove") { S.members = S.members.filter((m) => m.name !== S.me); S.me = null; }
    S.dialog = null; render(); $(".namechip, .nametab")?.focus();
  });
  $("#dlg-play").addEventListener("close", (e) => {
    const name = $("#play-form").dataset.game;
    if (e.target.returnValue === "play") {
      const on = [...$$("#play-form .xtoggle")].filter((x) => x.getAttribute("aria-pressed") === "true").map((x) => x.textContent);
      S.playing = name; S.inPlay = on;
    }
    S.dialog = null; render(); $(`[data-act="play"][data-game="${CSS.escape(name)}"], .playing`)?.focus();
  });

  // Prototype bar
  const sel = $("#proto-select");
  sel.innerHTML = SCREENS.map((s) => `<option value="${s.id}">${s.label}</option>`).join("");
  sel.addEventListener("change", () => go(sel.value));
  const step = (d) => { const i = SCREENS.findIndex((s) => s.id === S.screen); go(SCREENS[(i + d + SCREENS.length) % SCREENS.length].id); };
  $("#proto-prev").onclick = () => step(-1);
  $("#proto-next").onclick = () => step(1);
  $$("[data-theme-set]").forEach((b) => (b.onclick = () => { theme = b.dataset.themeSet; applyTheme(); writeHash(); render(); }));
  $("#proto-min").onclick = () => $(".proto").classList.toggle("min");
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select,[contenteditable]") || $("dialog[open]")) return;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });
  wideMQ.addEventListener("change", () => { if (S.tab === "library" && isWide() && !S.open && !S.emptyLib) S.open = "Wingspan"; render(); });
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => applyTheme());
  readHash();
})();
