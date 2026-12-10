# UI baseline: critique of the current UI

Baseline evidence for [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37), from the ticket [Critique the current UI with /impeccable](https://github.com/shahafashash/boardgames-app/issues/38). It records how the app looks on 2026-12-10, before the redesign. Treat the current look as anti-reference; keep the content and behaviour.

- `screens/`: every route and state at phone (390×844 at 2×) and laptop (1280×800) widths, in light mode, with real seeded data. That means the Slay the Spire Rulebook (137 Rules, accepted), Root's *Law* (539 numbered Rules, auto-accepted), Wingspan (left in review), an Expansion, 4 Threads (a follow-up, a flowchart Sketch, a scene Sketch, an off-topic Question) and a Pick taken through filters, nominations, Vote, winner and Wheel. The round "N" badge is the Next.js dev indicator, not app UI.
- `assessment-a-design-review.md`: the design review (Nielsen heuristics, cognitive load, personas), with all findings F1–F43.
- `assessment-b-detector-audit.md`: the `impeccable detect` source and page scans, plus a technical audit (accessibility, performance, theming, responsive, integrity).

Method: dual-agent. A and B ran as two isolated subagents and neither saw the other's output. Neither assessment changed any source code.

## Scores

**Design health: 18/40 (Poor).** The domain logic underneath is sound; the interface around it needs a full overhaul.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | The ~30 s answer shows plain "Thinking…", with nothing showing where you are or the Rulebook's status |
| 2 | Match with the real world | 2 | Pipeline jargon ("outline accepted", "(entry)", "Closest Rules") and verdicts that contradict their own citations |
| 3 | User control and freedom | 2 | No global navigation, no undo for Rule Delete and Merge, page images open in a new tab with no way back |
| 4 | Consistency and standards | 2 | Home has three names, back links vary, links and buttons are mixed for primary actions |
| 5 | Error prevention | 2 | "Accept outline" sits above 137 unreviewed Rules; Remove is next to Rename; a Vote with no votes still names a winner |
| 6 | Recognition over recall | 2 | Expansions in play sit below Ask; filters are blank number boxes; the Rulebook is a flat list |
| 7 | Flexibility and efficiency | 1 | A Question takes 3–4 taps, with no shortcut to the Game on the table |
| 8 | Aesthetic and minimalist design | 1 | The browser's default look; the Add Expansion form is always open; debug timings are shown; the Rulebook is ~61,000 px tall on phone |
| 9 | Error recovery | 2 | Raw error messages, and "No such page." as a dead end |
| 10 | Help and documentation | 2 | No guidance for reviewing an outline and no example Questions |

**Technical audit: 12/20 (Acceptable):** accessibility 3, performance 3, theming 1, responsive 3, implementation integrity 2.

## Design specificity verdict

**This UI isn't specific to the product: any app could use it unchanged.** Every screen uses the browser's default stylesheet in a single 480 px column, and on a laptop that column floats in about 800 px of empty white. Nothing on screen says board games, friends or night.

The tldraw Sketches are the only parts with character (hand-drawn type, coloured phase boxes). They are the emotional peak of the app and a possible seed for the visual direction.

The source detector found **0** issues in 66 files, but that is not a clean result: the scan matches text only, so rules such as contrast never ran on the source. The page scans (with a Member cookie, over CDP, at both widths) found 2 real issues: the green "End of Turn" Sketch label is 3.8:1 (minimum 4.5:1), and a one-word straggler line in the Library. Both detectors agree with the design review that **no design layer exists yet**.

## What works (keep it)

1. **The domain language and plain copy** match `GLOSSARY.md`, so the redesign can keep almost every noun.
2. **The answer is trustworthy by construction:** a verbatim quote, the answer, the cited Rule with its page, a separate "Not from the Rulebook" block, the question back, Flag as wrong, "Asked before", and queue awareness ("answering Dana, 2 waiting").
3. **The phone basics are sound:**
   - 44 px targets, and 16 px inputs so iOS doesn't zoom
   - no horizontal overflow at 390 px on any route
   - semantic HTML and a visible focus ring with a logical tab order
   - all page text outside the Sketches passes contrast
   - a solid native-`<dialog>` provider
   - tldraw loads only when needed

## Priority issues, for the redesign

1. **[F1, F3, F4 · P1] No app shell.** Asking about the Game on the table means Home → Library → Game → Ask, and Home is mostly Member admin.
   - Decide in: [How is the app navigated?](https://github.com/shahafashash/boardgames-app/issues/40)
2. **[F6, F7, F8 · P1] No visual system, no dark mode, no wide layout.** A white screen in a dim room is glare, and the laptop wastes ~70% of its width. Games are text only, so they can't be recognised at a glance.
   - Decide in: [Which visual world does the app take?](https://github.com/shahafashash/boardgames-app/issues/41) and [Which tokens and components make up the design system?](https://github.com/shahafashash/boardgames-app/issues/42)
3. **[F9, F41 · P1] The ~30 s answer wait.** It shows plain "Thinking…" with no progress, no elapsed time and no live region, so the wait gives a glancing table nothing and a screen reader nothing.
4. **[F23, F24, F25 · P1] The Rulebook screens.**
   - The Rulebook is a flat 137–539-item list with no tree, filter or jump.
   - Review puts 4 equal buttons on every Rule (548 for Slay the Spire), and Merge and Delete have no undo.
   - "Accept outline" sits above everything still unreviewed.
5. **[F10, F11, F12 · P1] Game page hierarchy.**
   - The Add Expansion form is always open and pushes Threads ~2,000 px down.
   - Ask, Search and Rulebook are tiny dotted links, while Edit and Remove are full buttons.
   - A Game in review looks the same as one with no Rulebook.
6. **[F33, F34, F35, F38 · P1/P2] Pick has no ceremony.**
   - The Wheel never spins, filters are typed numbers, and nominated Games repeat in "Games that fit".
   - The Vote is a column of identical "rank" buttons.
   - The winner is a plain heading: the flattest screen at the most social moment.

Accessibility requirements the new system must meet (from B):
- Label inputs properly, not with a placeholder.
- Announce answer streaming and live Pick changes politely.
- Return focus when dialogs close.
- Give repeated buttons names that say which item they act on.
- Sketch label colours must meet contrast.
- Wrapped links must not overlap (the global 46 px link padding).
- The expanded Sketch must be a real modal.

All 43 design findings are in Assessment A and all 13 audit findings in Assessment B.

## Behaviour bugs found on the way (not design: outside this map)

These change behaviour, not look, so the redesign map rules them out of scope. They deserve their own issues:

- **F17:** some answers open with "The rulebook doesn't cover this" and then cite the Rule that covers it (a model and prompt issue).
- **F15:** an off-topic Question ("best pizza topping") still lists three irrelevant Closest Rules.
- **F36:** a Vote nobody voted in still names a tie-break winner.
- **B P1:** the expanded Sketch isn't a real modal: focus stays behind it, Escape doesn't close it, and Tab reaches the page underneath (`Sketch.tsx:84-91`).
- **B P2:** `onLive` opens a new EventSource for every listener (`api.ts:67-71`); a Thread holds 2–3, which can hit the browser's 6-per-host limit over HTTP/1.1.
- **B P2:** the confirm and rename dialogs drop focus to the page body when they close (`Dialog.tsx:57-65`).

## Questions the evidence raises for later tickets

- Should Home *be* the Ask box for the Game on the table, with Library and Pick secondary? (navigation)
- Should the app split into "Tonight" (phone-first, glanceable, for Members) and a "Host's desk" (laptop-first, two panes) for Rulebook import and admin? (navigation)
- Should dark be the default theme for an app used at night? (visual world)
- Should the visual world borrow the Sketches' hand-drawn, tabletop language, or should Sketches be restyled to fit a calmer system? (visual world)
- Can the ~30 s wait be useful, for example by showing the matched Rules first, or ambient, with a sound or vibration when the answer lands? (states)
- Should an answer have a "show the table" big-text mode? (Game screens)

## Run notes

- **Seeding:** a scratch database on a dev server (port 3100). Data was seeded through the app's own API, imports ran through Docling, and answers came from Gemma 4 12B.
- **Browser:** no Chrome was installed, so Playwright's Chromium was installed to `~/Library/Caches/ms-playwright` and used for screenshots and the detector.
- **Plain URL scans** saw only the logged-out state, and `/pick` and Thread pages never went idle because of their live connections. B rescanned over CDP with a Member cookie.
- **Not done:** no live overlay was injected (no headed browser), touch gestures weren't simulated (emulated viewport only), and `.impeccable/critique` was not written (this branch is the archive).
- **Dark mode:** `dark-thread-*` was captured with `prefers-color-scheme: dark` and renders light, because the app has no dark mode.
