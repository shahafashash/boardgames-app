# Assessment A: Design Review, Game Night Companion (baseline for the redesign)

Scope: every screen in `baseline/docs/ui-baseline/screens/` (all phone captures, plus laptop home, library, search-results, thread-sketch-flowchart, rulebook-review), read against PRODUCT.md (Users, Operating Context, Principles), GLOSSARY.md, and the source in `src/app/**/page.tsx` and `src/client/*.tsx`. Mode: Operate. The detector was not run or read.

Evidence gaps (these are not app findings):
- `game-importing-*` shows Root with an accepted Rulebook, not an importing state. The importing copy was read from source (`RulebookScreen.tsx`: "Importing X… this takes a minute or two per PDF").
- `game-in-review-*` (Wingspan) looks identical to `game-no-rulebook-*` (Codenames). That is a real finding (F12), not a capture fault.
- `page-image-*` shows only "No such page." The capture had no valid `src`. The finding about that dead end stands (F27).
- `pick-wheel-spinning-*` is identical to `pick-wheel-result-*`, because there is no spin to capture (F33).
- `search-results-phone` caught the "Searching…" moment. The results were judged from the laptop capture.
- `dark-thread-*` renders in light mode. The app has no dark mode (F6).

---

## Design-specificity verdict

**Not specific. Any app could use this UI unchanged, and so far it is barely a design at all.** Every screen uses the browser's default stylesheet: Times-free system-ui, blue underlined links, grey bevelled buttons, bullet lists, `<fieldset>` borders and native file inputs, in one 480 px column. Nothing on screen says board games, friends or night. A to-do app or an internal admin page would look the same. On laptop the 480 px column sits in a white field about 800 px wide (home-laptop, library-laptop), so it is also not a laptop or tablet layout.

The only places with product character are the **Sketches** (tldraw hand-drawn fonts, coloured phase boxes). They are the strongest visual moment in the app, and they look as if they came from another product. The redesign should treat that warmth, a hand-drawn table-top feel, as a seed for the visual direction rather than an outlier.

Missed opportunities for character:
- The **Game** is never shown as an object. There is no box art, colour or silhouette, just a link and five rows of key/value text.
- The **Wheel** is a numbered list with "◀ stopped here". The most theatrical, social moment of the night has no spin.
- The **Pick** winner, the **Vote** and the "Who are you?" arrival get no ceremony.
- The language is admirably domain-true (Member, Library, Pick, Thread, Rulebook), but the visuals do nothing to carry it.

## Nielsen heuristics

| # | Heuristic | Score | Key issue | Findings that earn the next point |
|---|---|---|---|---|
| 1 | Visibility of System Status | 2 | Question stages exist in source (Waiting, Searching the Rules, Thinking, "model is busy: answering Dana, 2 waiting"), but a ~30 s answer shows only "Thinking…" in plain text with no progress, elapsed time or live region. There is no current location in the app. The game page doesn't show which Rulebook state it is in. | F9, F12, F3, F33 → 3 |
| 2 | Match System / Real World | 2 | Domain terms are good, but pipeline jargon leaks through: "outline accepted", "embedding for search not done yet", "(entry)", "(faq)", "draft rows for the Question test set", "Closest Rules", "Question back". An answer that opens "The rulebook doesn't cover this" and then quotes the rule that does. | F14, F15, F17, F22 → 3 |
| 3 | User Control and Freedom | 2 | Back links exist and removals are confirmed. But there is no global navigation, "Delete" and "Merge into previous" on a Rule apply at once with no undo, the page image opens in a new tab with no way back, and the "No such page." screen is a dead end. | F1, F24, F27 → 3 |
| 4 | Consistency and Standards | 2 | Home is "Game Night", then "← Tonight", then "Game Night" with no arrow. Back links read "← Back", "← Library" or a game name. "Pick a Game" leads to a page titled "Pick". Primary actions are sometimes links (Rulebook · Search · Ask) and sometimes buttons. The cited-Rules heading switches between "Rules" and "Closest Rules". | F2, F19, F20 → 3 |
| 5 | Error Prevention | 2 | Removals confirm through an in-page dialog. Rule Delete and Merge do not. "Accept outline" sits above a 137-Rule list nobody has reviewed. Remove sits next to Rename with equal weight, including on your own row. A Vote nobody cast still produces a "winner". | F24, F25, F5, F36 → 3 |
| 6 | Recognition Rather Than Recall | 2 | Good: "Asked before" suggestions while typing. Bad: Expansions in play are hidden below the follow-up box, complexity and time filters are blank number boxes with no scale, and the Rulebook is a flat 137-item list with no structure to recognise. | F21, F30, F23 → 3 |
| 7 | Flexibility and Efficiency | 1 | Every Question costs Home, Library, Game, Ask: 3–4 taps and two scrolls past forms. There is no "tonight's game", no recent games, no cross-game search, no jump to a Rule number, and Pick filters have to be submitted with "Set filters". | F1, F4, F31 → 2 |
| 8 | Aesthetic and Minimalist Design | 1 | Unstyled defaults with no hierarchy. The full Add Expansion form is permanently open on every game page above the Threads. Import timing debug text sits in the UI. The rulebook-numbered capture is about 61,000 px tall on phone. The Library is a key/value dump. | F6, F7, F10, F11, F23 → 2 |
| 9 | Error Recovery | 2 | Errors use `role="alert"`, but the text is raw `e.message` with a "Something went wrong" fallback. A failed import does show the problem and lets you attach again. "No such page." gives no route out. | F27, F28 → 3 |
| 10 | Help and Documentation | 2 | Helpful one-liners in places ("Fill in only what it changes…", "Tap your top 3… (3/2/1 points)", "Searching the Rules and asking Questions need the Rulebook…"). Nothing guides the Host through outline review, and nothing teaches what a good Question looks like or what a Sketch request is. | F26, F18 → 3 |
| **Total** | | **18/40** | **Poor** (12–19: the core experience needs a major overhaul, though the domain logic underneath is sound) | |

## Cognitive load

Checklist failures: **6 of 8, high load.**
- **Single focus: fail.** The game page mixes facts, three feature links, Edit/Remove, an always-open 6-field Expansion form and Threads. Pick puts filters, nominations, the candidate list, two start buttons and a timer on one page.
- **Chunking: fail.** Library cards are five unlabelled-weight rows each, and the Rulebook is 137 sibling items.
- **Grouping: fail.** Members rows wrap, and on phone Shahaf's "Remove" drops to its own line (home-phone). The Pick timer field sits *after* the Start buttons it configures.
- **Visual hierarchy: fail.** Everything is default weight. "Flag as wrong" is as big as "Ask a follow-up".
- **One thing at a time: fail.** Rulebook review shows Documents, Replace, Add documents, Accept, Rename-everywhere and 137 Rules, each with four action buttons, all at once.
- **Minimal choices: fail** (see the list below).
- **Working memory: pass, mostly.** Back links name the parent, and the Thread keeps the question in view. The exception is the Expansions-in-play state on Ask, which you have to remember to set.
- **Progressive disclosure: partial pass.** Rules use `<details>`, and Sketch has Expand. The Expansion form and the Pick filters do not.

Decision points with more than 4 visible options:
- Home (signed in): Not you?, Library, Pick a Game, and Rename/Remove × 4 Members = **11 controls**.
- Game page: Rulebook, Search, Ask, Edit, Remove, 6 Expansion fields, 3 mode checkboxes, Add Expansion, N Thread links = **15+**.
- Rulebook review: per Rule Fix path / Merge into previous / Split / Delete (4) × 137, plus Accept, Rename, Replace and Add. This is the worst screen in the app.
- Pick (nominated): 5 filter fields, Set filters, 4 Withdraw, 1 Nominate, Wheel, Vote, timer = **15**.
- Thread: Flag as wrong per answer, page links, Expand, follow-up box, Ask a follow-up, New question, Expansions in play. That is 6–8, acceptable only if grouped.

## Emotional journey

- **Arrival** ("Who are you?") is friendly in copy, but the bulleted grey buttons feel like a debug page. There is no sense of "tonight".
- **Valley 1, Host before Game Night:** attaching a Rulebook means a native file input, then a wait of "a minute or two per PDF" with static text, then a wall of 137 garbled-uppercase outline rows ("WHEN YOU CHOOSE TO PLAY A BIRD, DO THE FOLLOWING: › OR, p. 6 (entry)") ending in an "Accept outline" button. This is the highest-effort, lowest-reassurance moment in the product. The Host does not know what "good enough" looks like.
- **Valley 2, mid-game Question:** about 30 s of "Thinking…" while the table waits. There is no sense of progress, no answer shape preview, and nothing to glance at.
- **Peak (potential), the answer arrives:** quote, then answer, then cited page, then optionally a Sketch. Sketches are the emotional high point and do delight. But some answers open with "The rulebook doesn't cover this" and then cite the rule that covers it, which undercuts trust exactly at the peak (F17).
- **End, the Pick winner:** "Play Wingspan" in an h2 and a link. The ending of the social ritual, the moment everyone looks at one phone, is the flattest screen in the app. By the peak-end rule, the night's memory of the app is set here and at the answer, and both currently under-deliver.
- **Reassurance at high-stakes moments:** confirm dialogs on Remove are good. But Accepting an outline (which turns on answers for everyone) and deleting a Rule get no reassurance or undo.

## Strengths

1. **Domain language is precise and consistent with GLOSSARY.md:** Member, Library, Rulebook, Expansion, Thread, Pick, Wheel, Vote, "present". The copy is plain and human ("Who are you?", "New here? Your name:", "Nothing yet. If nobody nominates, the app suggests up to 6."). The redesign can keep nearly all the nouns.
2. **The answer anatomy is trustworthy by construction.** A verbatim quote, the answer, the cited Rule path with a page link, a separate "Not from the Rulebook" block, "Question back" when the question is ambiguous, Flag as wrong, "Asked before" de-duplication and queue awareness ("The model is busy: answering Dana, 2 waiting"). That directly serves the "Trustworthy answers" principle and gives the redesign a solid information model to style.
3. **Phone basics were considered.** 44 px minimum targets, 16 px inputs (no iOS zoom), whole-label checkbox targets, in-page `<dialog>` confirmations instead of `confirm()`, and `role="alert"`/`role="status"` on several messages. Sketches cap their inline height and offer full-screen Expand with pan and zoom.

## Findings

Locations are given as screen (capture) and file.

**Navigation / IA**

- **F1 · P1 · H3/H7 · Global, `src/app/layout.tsx`, every page.** There is no app shell or persistent navigation. Each screen has only a single back link at the top, so getting from a Thread in one Game to the Pick, or to another Game, means repeated back-tapping. Mid-game, "ask about the game we're playing" costs Home → Library → Game → Ask a Question. **Fix:** add an app shell with a bottom tab bar on phone (e.g. Tonight / Library / Ask / Pick) and a side rail on laptop and tablet. Make "the game on the table" a first-class context so Ask and Search are one tap from anywhere.
- **F2 · P2 · H4 · home, library, pick, rulebook, expansion-rulebook; `src/app/library/page.tsx`, `src/app/pick/page.tsx`, `RulebookScreen.tsx`.** Home is named three ways ("Game Night" h1, "← Tonight", "Game Night" without an arrow on Pick), and back links read "← Back", "← Library" or a game name. "Pick a Game" opens "Pick". **Fix:** one name for home (Glossary: Game Night), one breadcrumb or back pattern, and nav labels that match page titles.
- **F3 · P2 · H1 · all screens.** Nothing shows where you are, beyond the h1. **Fix:** the active state in the shell's nav, plus a persistent game context chip on game-scoped screens.
- **F4 · P1 · H7 · home-phone, `src/app/page.tsx`.** Home (signed in) is mostly Member administration (Rename/Remove × 4). Tonight's actual jobs (continue a Thread, ask about the game being played, start or join a Pick, see the live Pick) are two small text links. **Fix:** rebuild Tonight around live state: the current Pick or winner, "Playing: Root → Ask / Search / Rulebook", recent Threads, and who is present (avatars). Move Member management to a secondary screen.
- **F5 · P2 · H5 · home-phone, `src/app/page.tsx`.** Rename and Remove appear for every Member at equal weight, including yourself. On phone, Shahaf's Remove wraps onto its own line, detached from the name. **Fix:** put per-Member actions in an overflow menu or edit mode, keep rows on one line, and protect against removing yourself.

**Visual direction / system**

- **F6 · P1 · H8 · all screens, `globals.css`, `layout.tsx`.** There is no design system: browser-default links, buttons and fieldsets, inline styles, and no colour, type scale or spacing tokens. There is also **no dark mode** (`dark-thread-*` renders light, and no `color-scheme` or `prefers-color-scheme` exists). For a dim living room at night, a bright white screen is glare that pulls attention away from the table. **Fix:** build a token-based system (type scale, spacing, radius, surface and ink colours) with dark as a first-class, possibly default, theme, and `color-scheme` set. Sketches need a dark-safe canvas treatment too.
- **F7 · P1 · H8 · laptop captures, `layout.tsx` (`maxWidth: 480`).** On a 1280 px laptop the app is a 480 px strip with about 800 px of empty white. PRODUCT.md names a shared tablet or laptop at the table. **Fix:** real breakpoints. On tablet and laptop: Library as a grid, Game as a two-pane view (facts and actions | Threads), Thread with the Rules and page image beside the answer, and the Rulebook with an outline rail plus reading pane.
- **F8 · P2 · H8 · library, game, pick.** Games are only text. There is no image, colour or icon, so Games can't be recognised at a glance or across the table. **Fix:** a Game card with box art or a generated colour/initial tile, player-count and time chips, and mode icons.

**Asking a Question / Threads (the at-the-table core)**

- **F9 · P1 · H1 · ask-typed, thread-*, `ThreadScreen.tsx` L267–269.** About 30 s answers show only plain-text "Waiting…" / "Searching the Rules…" / "Thinking…". These lines are not live regions, and there is no progress or elapsed time. At the table that reads as "frozen?" and invites re-tapping or abandoning. **Fix:** a staged progress indicator (Searching → Found 3 Rules → Writing) that shows the found Rules early, an elapsed timer, `aria-live="polite"`, and a calm, glanceable "answer coming" state readable from arm's length. Let the asker put the phone down and get a cue (a sound, a haptic, or the title changing) when the answer lands.
- **F10 · P1 · H8/H6 · game-accepted, game-with-expansion, `src/app/library/[id]/page.tsx`, `ExpansionForm.tsx`.** Every game page shows the full Add Expansion form (name, players ×2, best count, time, complexity, 3 modes, button) permanently open. It pushes Threads, the history the group wants mid-game, below the fold (about 2,000 px down on phone). **Fix:** collapse it behind "Add an Expansion" (a sheet or dialog), and put Threads and Ask first.
- **F11 · P2 · H8 · game pages.** The three most-used actions (Rulebook · Search the Rules · Ask a Question) are small inline text links separated by dots. They are hard to hit one-handed and lack visual priority, while Edit and Remove (rare) get full buttons. **Fix:** make Ask a large primary action in the thumb zone, Search secondary, and Rulebook tertiary. Move Edit and Remove into an overflow menu.
- **F12 · P1 · H1 · game-in-review vs game-no-rulebook, `RulesFeatures.tsx`.** A game whose Rulebook is attached and waiting for review (Wingspan) shows exactly the same message as one with no Rulebook at all (Codenames): "…need the Rulebook, attached and its outline accepted. Attach or review the Rulebook". Members can't tell whether the Host has to do something or whether the import is still running. **Fix:** a per-game Rulebook status (None / Importing… / Ready for review / Ready) with a status chip in the Library and on the Game page.
- **F13 · P2 · H6 · ask-phone, `ThreadScreen.tsx`.** Ask a Question for Root puts "Expansions in play" *below* the submit buttons (thread-sketch-scene). So you choose what's in play after the button you would naturally have already pressed. **Fix:** show the in-play Expansions as chips above the input, defaulting to what the table set for tonight.
- **F14 · P2 · H2 · thread-*, `ThreadScreen.tsx` L288/298.** The headings "Closest Rules", "Question back" and "Not from the Rulebook" are system vocabulary and are styled as h2s louder than the answer itself. **Fix:** treat the answer as the hero. Show citations as compact tappable chips ("p. 12 · Player Turn › To play a card"), the question back as a highlighted callout ("To be sure: does the card show a cost?"), and the outside-the-rules part as a visually distinct "Table advice, not a rule" aside.
- **F15 · P2 · H2 · thread-outside-rules.** For "Who is the best pizza topping?" the app lists three irrelevant "Closest Rules" (Rewards, Pick Order, Event Card) and then answers "pepperoni". The citations add noise and fake rigour. **Fix:** when nothing relevant matched, say so and don't list Rules. Style off-topic replies lightly.
- **F16 · P2 · H8 · thread-answer-followup.** A follow-up exchange is only separated by an `<hr>`. The asker label ("Shahaf:" bold, question italic) is low-contrast in hierarchy, so a long Thread reads as one wall. **Fix:** a distinct question bubble or card per exchange with the Member's avatar, and the answer card under it.
- **F17 · P1 · H2/H4 · thread-answer-followup, dark-thread.** The answer opens "The rulebook doesn't cover this." and then explains what the rulebook says, citing it. It does this twice in one Thread. It contradicts the product's "Trustworthy answers" principle at the most important moment. This is partly a content/model issue, but the UI makes it worse by giving no separate *verdict* slot. **Fix:** give each answer a short, separately rendered verdict (Covered / Partly covered / Not covered) that the UI controls, then the explanation. Treat a mismatch between the verdict and the citations as a flag.
- **F18 · P2 · H10 · ask-phone.** The empty Ask screen is a blank textarea that doesn't say what makes a good Question, that you can ask for a drawing (a Sketch), or that answers take about 30 s. **Fix:** example prompts drawn from this Game's Rules ("Can the Marquise build in a clearing they don't rule?"), a "Draw it" toggle or hint, an expectation line ("Takes about half a minute"), and the game's recent Threads underneath.
- **F19 · P3 · H4 · thread-*.** "Ask a follow-up" is both the placeholder and the button label. "New question" sits beside it at equal weight. **Fix:** send-icon button attached to the input, with "New Question" as a secondary/text action.
- **F20 · P2 · H4 · thread-sketch-*, `Sketch.tsx`.** The Sketch caption runs into an inline "Expand" button that breaks the caption line ("…Start of Turn, Play, and End of Turn. [Expand]"). The visual flow wobbles. **Fix:** caption below, and an expand affordance overlaid on the Sketch corner (tap the Sketch to expand).
- **F21 · P2 · H6 · thread-sketch-scene.** The scene Sketch puts a "ruled clearing" inside the "far" group *and* in a separate "ruled" group, and a "sawmill" under "near". The picture is confusing about the very distinction asked about. That is content, but the UI gives no "this Sketch is unclear" path apart from flagging the whole answer. **Fix:** a per-Sketch "Redraw" or "Doesn't help" action, and a legend region.
- **F22 · P3 · H2 · game-accepted Threads list.** Thread entries show "Shahaf, 12/10/2026", an ambiguous US date, and nest follow-ups as bullets with "(Shahaf)". **Fix:** relative time ("tonight", "last Thursday"), a Member avatar, and the follow-up count.

**Rulebook import and browsing (Host)**

- **F23 · P1 · H8/H6 · rulebook-accepted, rulebook-numbered, rulebook-review*, `RulebookScreen.tsx`.** The Rulebook is one flat `<ol>` of every Rule (137 for Slay the Spire, and the numbered Root book renders about 61,000 px tall on phone), each a `<details>` row showing its full heading path. There is no hierarchy, no collapse by section, no in-page search and no jump to a section. Mid-game browsing is impractical. **Fix:** an outline tree that collapses by top-level heading, a sticky section index (side rail on laptop, sheet on phone), filter-as-you-type, and a reading view for a single Rule with prev/next and a page thumbnail.
- **F24 · P1 · H5/H3 · rulebook-review, `RulebookScreen.tsx` L246–251.** "Merge into previous" and "Delete" change the Rulebook at once, with no confirmation and no undo. With four equal buttons per Rule on 137 Rules, a mis-tap is likely. **Fix:** an Undo toast for Merge, Delete and Split (preferred over confirms), visually de-emphasised destructive actions, and per-Rule actions in an overflow menu.
- **F25 · P1 · H5 · rulebook-review.** "Accept outline" sits at the top, before any of the 137 Rules have been looked at, and nothing shows review progress. **Fix:** a review flow: flag suspicious Rules (garbled ALL-CAPS paths, "(entry)" fragments, one-word headings), show "12 to check", and put Accept at the end or in a sticky footer that shows what was checked.
- **F26 · P2 · H10/H2 · rulebook-review.** The instructions ("fix heading paths, merge, split or delete Rules") assume the Host knows what a good outline is. The "Rename a heading everywhere" select (with "empty removes it") is powerful but cryptic. **Fix:** one short example of a bad row and its fix, and inline before/after previews for Rename everywhere.
- **F27 · P2 · H3/H9 · page-image, `src/app/page-image/page.tsx`, `RulebookScreen.tsx` L237.** Page links open in a new tab (`target="_blank"`) with no back link. A bad link gives a bare "No such page." with no title, nav or way out. On a phone, new tabs at the table are disorienting. **Fix:** open the page image in an in-app viewer (a sheet or full-screen dialog with pinch-zoom and close) and give the error state a route back.
- **F28 · P2 · H9 · all screens, `ThreadScreen.tsx` L362.** Errors render raw `e.message` (server or HTTP text) with "Something went wrong" as the fallback, as a bare paragraph usually at the top, away from the control that failed. **Fix:** map errors to plain-language, actionable copy next to the source ("Couldn't reach the model. It may be busy. Try again"), and keep the typed Question.
- **F29 · P3 · H2/H8 · rulebook-review/accepted.** The debug line "Last import: reading the PDFs 60 s, building Rules 0.0 s, linking 0.0 s, embedding for search not done yet" is shown to Members. **Fix:** hide it behind a Host-only "Import details" disclosure. Show "Search is still being prepared" as a status only if it matters.
- **F30 · P2 · H6 · expansion-rulebook, rulebook-review.** File handling uses native "Choose Files / No file chosen" inputs, with "Replace with:" inline on each document. On phone this is tiny and unclear. **Fix:** a drop zone or large "Add PDFs" button that labels file roles (Rules / FAQ / Errata / Reference), shows per-file import progress, and puts Replace in a per-document menu.

**Library**

- **F31 · P2 · H7/H6 · library.** The Library is a long key/value list with no sort, filter, or "best with tonight's headcount" view. "not set" in italics is noise. **Fix:** a card grid, sort and filter chips (players present, time), and hidden empty fields.
- **F32 · P3 · H2/H8 · library footer.** "For the Host: download answers flagged as wrong as draft rows for the Question test set" is developer workflow on a Member-facing screen. **Fix:** move it to a Host/settings area and reword it.
- **F37 · P2 · H5/H6 · add-game-form, `GameForm.tsx`.** Add a Game opens inline *above* the whole Library list, with label-left inputs of uneven widths. "Players (required)" has two unlabelled boxes joined by a dash, and Cancel sits under Add at the same weight. **Fix:** a dedicated sheet or page with stacked labels, a min/max stepper, complexity as a 1–5 segmented control, and Cancel as a secondary action.

**Pick / Wheel / Vote**

- **F33 · P1 · H1/H8 · pick-wheel-spinning, pick-wheel-result, `src/app/pick/page.tsx` L301–308.** The Wheel never spins. It shows a numbered list with "◀ stopped here", and the "spinning" state is identical to the result. This is the most social, glanceable moment of Game Night, and it gives no suspense, no shared moment and no clear result from across the table. **Fix:** a real animated wheel, synced across phones, with reduced-motion fallback, and a large winner card (box art, name, "Open Wingspan", "Ask about the setup").
- **F34 · P2 · H6/H5 · pick-filters, pick-nominated.** Filters are blank number boxes ("Complexity from __ to __", "Time available (min) __") that need an explicit "Set filters". The Players count of 4 is prefilled, apparently from present Members, without saying so. **Fix:** chips and steppers that apply instantly (Players: 4 present ✓, Time: ≤60 / ≤90 / any, Weight: light / medium / heavy, Modes) and a count of "5 games fit".
- **F35 · P2 · H4/H8 · pick-nominated.** The nominations list and the "Games that fit" list repeat the same games. Only un-nominated games get a "Nominate" button, so the list looks inconsistent, with one button floating mid-list. "timer (min, optional)" appears *after* the Start buttons. **Fix:** one list of fitting games with a toggle-style Nominate on each, showing nominators as avatars. Put the Wheel and Vote choice in a bottom action bar, with the Vote timer inside the Vote option.
- **F36 · P2 · H5 · pick-winner.** A Vote closed with nobody voting shows "Points: 0, 0, 0, 0 … Tie… the draw chose Slay the Spire" and "Play Slay the Spire". The app crowns a winner nobody chose. **Fix:** when no votes were cast, offer "No one voted: reopen the Vote or spin the Wheel" instead of declaring a winner.
- **F38 · P2 · H6/H1 · pick-vote.** Ranking uses identical "rank" buttons that change to "#1". The list doesn't reorder and there is no visual podium. "Voted: nobody yet / Waiting for: Dana, Maya, Shahaf, Yoni" is plain text. **Fix:** tap-to-rank with large 1/2/3 badges and a "your ranking" summary strip, voter avatars that fill in as people vote, and a visible countdown ring.
- **F39 · P3 · H4 · pick-none.** An empty "Pick" page with a single "Start a Pick" button says nothing about what a Pick is or who joins. **Fix:** a one-line explainer plus present Members, and a "Start a Pick" primary action in the thumb zone.

**Arrival / identity**

- **F40 · P2 · H8/H4 · home-nobody.** "Who are you?" renders Members as bulleted grey buttons, with a "New here?" input and Join below. It feels like a debug form at the first touch of the night. **Fix:** large name tiles or avatars in a grid, with "I'm new" as a distinct tile that opens a sheet.

**Accessibility (WCAG 2.2 AA, design-level)**

- **F41 · P1 · H1 (a11y) · `ThreadScreen.tsx`, `pick/page.tsx`.** Live changes (answer streaming, queue state, nominations, vote progress, Wheel result) are pushed over `onLive` but mostly not announced. Only some messages have `role="status"`/`role="alert"`. **Fix:** polite live regions for answer arrival, Pick state changes and vote progress, and move focus to the winner and the answer on arrival.
- **F42 · P2 · a11y · thread-sketch-*, `Sketch.tsx` L85.** The expanded Sketch is a `div role="dialog"` with a white background (no focus trap or Esc visible in markup review). Inline Sketches rely on a caption for meaning, and there is no text alternative for the diagram structure. **Fix:** use a real `<dialog>` with a focus trap and Esc, and give flowcharts a text outline (the steps as a list) as their accessible equivalent.
- **F43 · P2 · a11y · all.** Default blue links on white pass contrast, but the redesign must keep 4.5:1 in dark mode, visible focus rings (default rings vary by browser), and target spacing: on home-phone and pick-nominated, adjacent 44 px buttons sit 8 px apart (WCAG 2.2 2.5.8 is met, but misses are easy one-handed).

## Persona red flags

**Casey, distracted one-handed phone user (primary for this product)**
- Primary actions sit at the *top* (Ask a Question link, Add a Game, Accept outline, Start a Pick, Search). The bottom half is empty on most screens (ask, search, pick-none, expansion-rulebook).
- Ask is 3–4 taps deep, behind tiny inline links (F1, F11).
- A ~30 s answer gives no glanceable progress, and nothing calls Casey back once they look away (F9).
- Pick filters need typing numbers into small boxes, then a submit (F34).
- The textarea `autoFocus` opens the keyboard on Thread screens, covering the answer just delivered.

**Sam, accessibility-dependent**
- Streaming answers and live Pick updates are not announced (F41).
- The Sketch dialog is a custom div (F42).
- The 137-item `<details>` list gives a screen-reader user no headings to navigate. The Rulebook has a single h1/h2 and no section headings (F23).
- There is no dark mode, and a bright screen in a dim room hurts low-vision users (F6).

**Jordan, first-timer (a new friend joining the group)**
- "Closest Rules", "Question back", "outline accepted", "(entry)" and "(faq)" are unexplained (F14, F26).
- The empty Ask screen has no examples (F18).
- The game page doesn't explain why Ask is missing for Wingspan, or who can fix it (F12).

**Project persona: "Noa", a Member mid-game asking one-handed**
- *Profile:* holding cards in one hand, phone in the other, in a dim room, with three friends waiting on the ruling. They need a yes/no plus the cited rule, readable at arm's length.
- *Red flags:*
  - There's no "current game" shortcut (F1, F4).
  - The answer's verdict is buried in, or contradicted by, its first sentence (F17).
  - Citations are tiny underlined "p. 12" links that open a new tab (F27).
  - The bright white UI (F6).
  - Nothing to show the table: no "big text" or "show everyone" view of the ruling.
  - Expansions in play are set below the Ask button, so an answer may silently ignore the Riverfolk Expansion (F13).

**Project persona: "Shahaf", the Host importing a Rulebook before Game Night**
- *Profile:* at home earlier in the day, maybe on the laptop, preparing a new game so the group can learn it tonight. Wants confidence that answers will be right.
- *Red flags:*
  - The laptop layout is a 480 px strip, wasting the screen exactly where review needs a side-by-side outline and page view (F7).
  - Import progress is static text (F30).
  - A 137-row review with 548 equally weighted action buttons and no undo (F24).
  - No guidance on what to fix, and "Accept outline" before reviewing anything (F25, F26).
  - Debug timings (F29).
  - Members see "attach or review" as if they should act (F12).

**Riley, stress tester**
- A Vote with zero votes still crowns a winner (F36).
- An off-topic Question returns fake citations (F15).
- Answers contradict their own verdict (F17).
- "No such page." dead end (F27).
- Deleting a Rule can't be undone (F24).

## Provocative questions

1. If the app's real job at the table is "settle it in seconds", should the home screen *be* the Ask box for the game on the table, with Library and Pick secondary? What is "Tonight" if not that?
2. Who is the audience of a ruling: the asker or the whole table? Should an answer have a "show the table" mode (huge verdict, rule quote, page thumbnail), meant to be turned around and shown?
3. With ~30 s waits a fact of life, can the wait become useful (show the matched Rules first so the table can read along), or ambient (put the phone down and get a sound or vibration)?
4. The Sketches are the only part with personality. Should the whole visual world borrow their hand-drawn, table-top language, or should Sketches be restyled to fit a calmer system?
5. Should dark mode be the *default* for an app used at night around a table, with light as the daytime Host-prep theme?
6. Is Rulebook review a Host-only workspace (laptop-first, two-pane, keyboard) that should look and behave differently from the Member-facing, phone-first, glanceable surfaces? Should the IA split into "Tonight" and a "Host's desk"?
7. Should the Pick result hand off into the game (open its Rulebook quick-start, Tutorial, setup Sketch), making the end of the Pick the start of learning?
