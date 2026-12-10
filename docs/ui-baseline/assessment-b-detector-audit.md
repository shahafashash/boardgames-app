# Critique B: detector, browser evidence and technical audit

Target: /Users/shahafashash/Desktop/projects/boardgames-app (src/app, src/client), served at http://localhost:3100.
Independence: critique-A.md was not opened.

## 1. CLI scan (source)

`impeccable detect --json src/app src/client` exited 0 and returned `[]`. A rerun with `--no-config` also returned 0 findings. No inline `impeccable-disable` comments exist in src/, and .impeccable/config.json has no detector ignores.

The empty result is an undercount, not a clean bill. The detector reported: "66 files scanned with regex matching only (.css, .ts, .tsx). Rules that need a parsed page (tiny-text, low-contrast and other element rules) did not run on them." The URL and CDP scans below provide the rendered evidence.

## 2. URL scans (rendered)

**Plain URL scans** (`detect --json <url> --viewport WxH`, IMPECCABLE_BROWSER set to the Playwright Chromium):
- These ran without the Member cookie, so they scanned the cookie-less state.
- `/`, `/library` and `/library/1/rulebook` completed at both viewports.
- `/library/1/threads/2` and `/pick` failed twice at both viewports with "Navigation timeout of 30000 ms exceeded" (exit 1). Cause: these pages open a long-lived `EventSource("/api/live")`, so the load never settles.

**CDP scans (authoritative)**:
- Method: launched Chromium through Playwright with `--remote-debugging-port=9333`, set the `member=1@…` cookie, loaded each page, waited 3.5 s, then ran `detect --json --cdp 9333`.
- Pages: 5 pages at 390x844 and at 1280x800, all logged in as Member "Shahaf". This also worked around the SSE timeout.
- Screenshots: /private/tmp/claude-501/s/190273820145/scratchpad/cdp/

| Page | 390x844 | 1280x800 |
|---|---|---|
| / | 0 | 0 |
| /library | 0 | 1 advisory: `straggler`. "Expansion)" sits alone on the last line of `li:nth-of-type(2) > dl > div:nth-of-type(5) > dd` (GameDetails) |
| /library/1/threads/2 (flowchart Sketch) | 1 warning: `low-contrast`. 3.9:1 (needs 4.5:1), text #099268 on #ffffff, tldraw text label "End of Turn" | same 1 warning |
| /library/1/rulebook | 0 | 0 |
| /pick (seeded in the "winner" phase) | 0 | 0 |

Totals: 2 primary `low-contrast` findings (the same element at both viewports) and 1 advisory `straggler`.

### Verifying the detector findings in context

- **low-contrast, "End of Turn" (true positive, minor).**
  - Playwright measured rgb(9,146,104), font 18px × 0.988 camera zoom ≈ 17.8 px, normal weight, on the canvas background #f9fafb. That is slightly worse than the #fff the detector assumed (about 3.8:1), and below 18.66 px bold or 24 px regular, so it counts as normal text and needs 4.5:1.
  - Source: the phase label colours come from `PHASE_COLORS` in src/sketch/flowchart.ts:183 (`["blue","red","green","violet","orange","light-blue"]`).
  - By extension (not rendered here, since the seed has only 3 phases): tldraw's "orange" and "light-blue" text would be lower still (about 3.4:1 and about 2.8:1). The same goes for the light-* entries in anatomy.ts:82 and SCENE_COLORS in scene.ts:26, wherever they colour text.
- **straggler (true but trivial).** This is a one-word orphan in a `<dd>`. It is advisory only.
- **No false positives among the detector findings.**
- **False positives in my own measurement script (excluded from the findings):**
  - 104 "overlapping link targets" on /library/1/rulebook. These were `Page N` links inside closed `<details>`, which Chrome still lays out under content-visibility. With a rule opened, Page 1 and Page 2 sit side by side with no overlap.
  - Checkboxes measured at 22x22 on /library/1. globals.css makes the whole `<label>` a 44 px target, which satisfies SC 2.5.8.
  - The Next.js dev-tools "N" badge. It appears only in development.

## 3. Technical audit

### Audit health score

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 | The full-screen expanded Sketch is not modal: focus stays behind it, Tab leaves it, and Escape does not close it |
| 2 | Performance | 3 | Each `onLive()` call opens its own EventSource, so 2–3 persistent connections per screen on HTTP/1.1 |
| 3 | Theming | 1 | No tokens, no custom properties, no `color-scheme`, no dark mode. The page renders in browser defaults, as the CSS says it should for now ("design is still open") |
| 4 | Responsive design | 3 | No overflow at 390 px. A global 44 px floor applies to controls. Inline links padded to 46 px overlap neighbours on wrapped lines. Long file names overflow at 200 % text |
| 5 | Implementation integrity | 2 | Coherent functional scaffold with no product-specific visual system. Two dialog patterns (native `<dialog>` and a hand-rolled div) and 30 inline `style={{}}` sites |
| **Total** | | **12/20** | **Acceptable** (significant work needed) |

### Implementation integrity verdict: FAIL as a product-specific system, PASS as an honest scaffold

- Every screen states "Plain, functional screen: the phone design is still open" (for example src/app/page.tsx:3 and src/app/globals.css:2).
- What renders is unstyled HTML: Times-like system UI, default blue links, grey OS buttons. The only exception is the tldraw Sketch, which is the one product-specific visual in the app.
- There is no drift because there is no system to drift from. The detector's near-silence reflects the absence of styling, not quality.
- Structure is semantically sound and specific to the domain: Members, Library, Rulebook outline review, Threads with cited Rules and page images, Pick with Wheel and Vote.

### Findings by severity

Counts: P0 0, P1 1, P2 8, P3 4.

#### P1

**[P1] Expanded Sketch overlay is not a real modal**

| | |
|---|---|
| Location | src/client/Sketch.tsx:84-91 (`<div role="dialog" aria-label="Sketch" style={{position:"fixed", inset:0, …}}>`) |
| Category | Accessibility |
| WCAG | 2.4.3 Focus Order, 2.4.11 Focus Not Obscured (Minimum), 2.1.1 Keyboard; ARIA dialog pattern |
| Command | $impeccable harden |

Verified in Playwright:
- After tapping Expand, focus stays on the "Expand" button, which is now hidden under the full-screen overlay.
- Escape does nothing: the overlay is still open.
- Tab goes Close, then "Flag as wrong", the textarea and so on. All of those are hidden behind the overlay.
- There is no `aria-modal`, no focus move, and no focus return.

Impact: keyboard and switch users cannot see where focus is, and screen-reader users can wander the page underneath.

Fix: reuse the existing native `<dialog>` and `showModal()` pattern from src/client/Dialog.tsx. That gives inert background, Escape handling and focus management. Then return focus to "Expand".

#### P2

**[P2] Question box and rule search have placeholder-only labels**
- Location: src/client/ThreadScreen.tsx:155-162 (textarea "What do you want to know?" / "Ask a follow-up") and src/app/library/[id]/search/page.tsx:55 (input "What do you want to look up?").
- WCAG: 3.3.2 Labels or Instructions, 1.3.1.
- Impact: the hint disappears once typing starts. The accessible name comes only from the placeholder fallback.
- Fix: add a visible or `aria-label`led label.
- Command: $impeccable harden.

**[P2] Rulebook "Add documents" file input has no label**
- Location: src/client/RulebookScreen.tsx:136 (also :101 in the attach form). The file inputs in the "Replace with:" rows are labelled.
- WCAG: 4.1.2, 1.3.1.
- Impact: screen readers announce only "Choose Files", with no purpose.
- Command: $impeccable harden.

**[P2] Streaming answer progress is not announced**
- Location: src/client/ThreadScreen.tsx:267-271 ("Waiting…", "Searching the Rules…", "Thinking…", the streamed quote and answer) and Sketch.tsx:58-59 ("Drawing a Sketch…"). The same applies to Pick live updates (nominations, "Voted:", the countdown) in src/app/pick/page.tsx:97-107 and 213-219.
- WCAG: 4.1.3 Status Messages.
- Impact: a screen-reader user who asked a question hears nothing until they go looking. The 16 `role=alert` and `role=status` uses cover errors only, not progress.
- Fix: wrap the exchange status and answer in `aria-live="polite"`.
- Command: $impeccable harden.

**[P2] Focus is lost after a confirm or rename dialog closes**
- Location: src/client/Dialog.tsx:57-65. React unmounts the `<dialog>` instead of calling `.close()`.
- Verified: after Rename and then Escape, `document.activeElement` is `<body>`.
- WCAG: 2.4.3 Focus Order.
- Impact: keyboard users restart from the top of a long Members, Rulebook or Thread list.
- Fix: store the opener and refocus it on close.
- Command: $impeccable harden.

**[P2] Ambiguous repeated button names**
- Location: src/app/page.tsx:97-115 ("Rename" or "Remove" ×N, without the member name), src/app/pick/page.tsx:203 (vote buttons named "rank" or "#1", with the game name outside the button) and src/app/library/[id]/page.tsx:151.
- WCAG: 2.4.6 Headings and Labels, 4.1.2.
- Impact: in a screen reader's button list, "Remove, Remove, Remove" are indistinguishable, and these are destructive actions.
- Fix: `aria-label={`Remove ${m.name}`}` and `aria-label={`Rank ${game}`}`.
- Command: $impeccable clarify.

**[P2] Inline Sketch exposes `role="application" aria-label="tldraw"` to assistive technology**
- Location: src/client/SketchCanvas.tsx:34-44 (tldraw's container).
- Impact: screen readers hear the library's brand name instead of the Sketch brief, and get an application role on a read-only picture. The `<figcaption>` brief exists but is not tied to the canvas.
- WCAG: 1.1.1, 4.1.2.
- Fix: for the inline variant, mark the canvas wrapper `aria-hidden` and let the figure and figcaption carry the meaning, or label it from `sketch.brief`.
- Command: $impeccable harden.

**[P2] Inline links padded to 46 px overlap neighbours on wrapped lines**
- Location: src/app/globals.css:56-58 (`a { padding-block: 14px }`).
- Verified on /library/1: Thread links "Who is the best pizza…" (y 1114–1160) and "Can you draw me a flowchart…" (y 1150–1214) overlap by 10 px. The later link wins taps in the shared band. The same applies to any run of wrapped `p. N` / `Page N` links and "See:" or "Cited by:" lists.
- Category: Responsive (touch). WCAG: 2.5.8 Target Size. Each target passes by size, but the hit areas overlap, so taps land on the wrong item.
- Fix: give list links block-level 44 px rows instead of inline padding.
- Command: $impeccable adapt.

**[P2] One EventSource per subscription**
- Location: src/client/api.ts:67-71 (`onLive` does `new EventSource("/api/live")` on every call).
- Scale: ThreadScreen opens 2 (`queue` and `thread`, at ThreadScreen.tsx:62-63), ThreadList 1, and Pick 1. An asked question adds a streaming response.
- Impact: on HTTP/1.1 (a LAN `next start`), browsers cap connections at 6 per origin. Two tabs of a Thread plus a stream can stall ordinary fetches.
- Side effect: this is also why plain-URL detector scans time out.
- Fix: share one EventSource module-wide and fan events out to subscribers.
- Category: Performance.
- Command: $impeccable optimize.

#### P3

**[P3] Sketch text colours below 4.5:1**
- Location: src/sketch/flowchart.ts:183 and the anatomy and scene palettes. "End of Turn" renders at 3.8–3.9:1 (detector-confirmed).
- WCAG: 1.4.3.
- Fix: use a dark `labelColor` for phase text, or drop green, orange and light-blue from the text palettes.
- Command: $impeccable colorize.

**[P3] Controls are fixed at 16 px and long filenames don't wrap**
- Location: src/app/globals.css:12 (controls fixed at 16 px) and the document name at RulebookScreen.tsx:123.
- At 200 % root text, body text scales to 32 px but buttons and inputs stay at 16 px. The document name `Slay_the_Spire_-_Rulebook_v2.30_Repri…` overflows by 159 px horizontally because it has no `overflow-wrap`.
- WCAG: 1.4.4 Resize Text, 1.4.10 Reflow.
- Fix: use `font-size: max(16px, 1rem)` and `overflow-wrap: anywhere` on file names.
- Command: $impeccable adapt.

**[P3] No dark mode or `color-scheme`**
- Under `prefers-color-scheme: dark` every page stays white, because body `background` is transparent and `color-scheme` is `normal`. The expanded Sketch hard-codes `background: "white"` (Sketch.tsx:85).
- Not broken, just absent. For a game-night app used in dim rooms, it is a deliberate design gap to close when the design phase lands.
- Command: $impeccable colorize.

**[P3] Flag notice uses `role="alert"` for persistent content**
- Location: ThreadScreen.tsx:273.
- Impact: every flagged answer fires an alert each time a Thread loads.
- Fix: a static note or `role="note"` is enough.
- Command: $impeccable polish.

### Systemic patterns

- **No design layer.** There are 0 CSS custom properties, and 30 inline `style={{…}}` objects scattered across files (input widths 56, 64, 72 and 80, margins, `#ccc`, `#888`, `white`). The global stylesheet handles only touch-size floors. Theming is not inconsistent; it doesn't exist yet. The source comments say this is intentional.
- **Two overlay mechanisms.** One is a well-built native `<dialog>` provider (Dialog.tsx). The other is an ad-hoc fixed div (Sketch.tsx). The ad-hoc one causes the P1.
- **Live and streaming UI is built for sighted users only.** Errors are announced; progress and other phones' changes are not.
- **The global touch-size rules are broad CSS hacks.** `a { padding-block: 14px }` and margins on all `button`s get 44 px targets cheaply but cause overlap and spacing side effects in lists.

### Positive findings

- **No reflow problems at 390 px.** All 10 routes checked had 0 px horizontal overflow at 390 px, and every control was at least 24 px. Apart from the inline-link case above, controls are at least 44 px. The whole checkbox label is the target.
- **Form fields use 16 px**, so iOS doesn't zoom on focus (globals.css:12).
- **Native semantics throughout.** Every page has one `<main>` and a sane h1→h2 order. The code uses `<details>`/`<summary>` for Rules, `<fieldset>`/`<legend>` for Modes and Expansions in play, `<figure>`/`<figcaption>` for Sketches, and `aria-label` on the min/max player pair. Errors use `role="alert"`.
- **Focus is always visible.** The default ring was present on every tab stop on every page, and tab order follows the visual order.
- **The native-dialog provider is solid.** Dialog.tsx uses `showModal()`, autofocuses the first field, and turns Escape into "cancelled". It replaces `prompt()`/`confirm()` on phones.
- **Contrast is fine outside the Sketch.** All DOM text passes AA in light mode.
- **Heavy code is isolated.** tldraw is lazy-loaded (`dynamic(..., { ssr: false })`, Sketch.tsx:18), so only Thread pages with a Sketch pay for it. The inline canvas uses `pointer-events: none`, so page scrolling over a Sketch works on touch.
- **Rulebook polling is bounded** to the "importing" state (RulebookScreen.tsx:33-37).

## 4. Run notes and skipped steps

- **Live-server overlay skipped.** There is no headed browser for the user and this was a delegated read-only run. No live-server was started, no script was injected into the project, and nothing needs cleanup.
- **Plain URL scans ran without the Member cookie.** The detector has no cookie option. 2 of 5 pages (/library/1/threads/2, /pick) timed out because of SSE. I replaced these with CDP scans on a cookie-seeded Playwright Chromium, which covered all 5 pages at both viewports.
- **Coverage gaps:**
  - /pick was seeded in the "winner" phase only, so the filter, nominate and vote screens were not rendered.
  - Touch gestures were not synthesized. Evidence comes from an emulated 390x844 viewport in Chromium, not a device.
  - The Sketch palette contrast for orange and light-blue is inferred, not rendered.
- **Persistence skipped.** No audit-storage or critique snapshot was written, because this was a delegated read-only run. Project source was not edited.
- **Artifacts** are in /private/tmp/claude-501/s/190273820145/scratchpad/:
  - cdp/ (screenshots and scan JSON)
  - audit/ (results.json, plus dark-mode and 200 % screenshots, expanded.png, dialog.png)
  - url/ (plain URL scan output and errors)
  - pw/cdpscan.cjs, pw/audit.cjs, pw/audit2.cjs and pw/audit3.cjs (the measurement scripts)
