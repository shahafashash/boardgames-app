---
name: Game Night Companion
description: The Player Aid. Every answer is a die-cut reference card on the game table.
colors:
  ink: "#16203A"
  ask: "#F2A93B"
  rules: "#2BA39A"
  pick: "#E9665A"
  danger: "#B3261E"
  on-danger: "#FFFFFF"
  table-dark: "#16203A"
  table-raised-dark: "#1D2948"
  rail-dark: "#101830"
  line-dark: "#2C3A60"
  field-line-dark: "#7A88AA"
  on-table-dark: "#E8ECF5"
  on-table-muted-dark: "#A9B4CF"
  stock-dark: "#EEF0F4"
  stock-tucked-dark: "#DEE2EA"
  table-light: "#DCE2EC"
  table-raised-light: "#EEF1F6"
  rail-light: "#F5F7FA"
  line-light: "#BFC8D8"
  field-line-light: "#6F7C9A"
  on-table-light: "#16203A"
  on-table-muted-light: "#47536F"
  stock-light: "#FBFCFD"
  stock-tucked-light: "#ECEFF4"
  stock-rule: "#C5CBD8"
  stock-well: "#FFFFFF"
  stock-field-line: "#6F7C9A"
  on-stock: "#16203A"
  on-stock-muted: "#4A5677"
  ask-mark-light: "#9F6209"
  rules-mark-light: "#1C7D75"
  pick-mark-light: "#C23B31"
  ask-text: "#8F560A"
  rules-text: "#17706A"
  pick-text: "#B4372D"
  rules-numeral-dark: "#4CC3B8"
  rules-numeral-light: "#145F5A"
  danger-text: "#9A2A21"
  danger-mark-dark: "#FF8F84"
  game-cobalt: "#4469CF"
  game-plum: "#8E57B0"
  game-moss: "#5E7F3A"
  game-umber: "#9A5B33"
  game-sky: "#2B77AB"
  game-rose: "#B0507D"
typography:
  display:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  verdict:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  heading:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  label:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1
  band:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.08em"
  lead:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.42
  body:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  small:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  meta:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.35
  button:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1
  sketch:
    fontFamily: "Shantell Sans, Figtree, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
rounded:
  card: "18px"
  tab: "14px"
  control: "12px"
  tile: "10px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
  "14": "56px"
components:
  button-primary-ask:
    backgroundColor: "{colors.ask}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-primary-rules:
    backgroundColor: "{colors.rules}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-primary-pick:
    backgroundColor: "{colors.pick}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-primary-neutral-dark:
    backgroundColor: "{colors.on-table-dark}"
    textColor: "{colors.table-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-primary-neutral-light:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.table-light}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-danger}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  input-dark:
    backgroundColor: "{colors.table-raised-dark}"
    textColor: "{colors.on-table-dark}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "48px"
  input-light:
    backgroundColor: "{colors.table-raised-light}"
    textColor: "{colors.on-table-light}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "48px"
  card:
    backgroundColor: "{colors.stock-dark}"
    textColor: "{colors.on-stock}"
    rounded: "{rounded.card}"
  card-light:
    backgroundColor: "{colors.stock-light}"
    textColor: "{colors.on-stock}"
    rounded: "{rounded.card}"
  page-chip:
    backgroundColor: "{colors.on-stock}"
    textColor: "{colors.stock-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  nav-item-active-dark:
    backgroundColor: "{colors.stock-dark}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tab}"
    height: "54px"
  nav-item-active-light:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock-dark}"
    rounded: "{rounded.tab}"
    height: "54px"
  game-monogram:
    textColor: "#FFFFFF"
    rounded: "{rounded.tile}"
    size: "44px"
---

# Design System: Game Night Companion

This file holds the rules, tokens and components. Two kinds of prototype show them rendered, in both modes, and are the visual source of truth:

- The [design-system specimen](https://github.com/shahafashash/boardgames-app/blob/prototype/design-system/docs/design-system/specimen.html) (branch `prototype/design-system`): tokens and the base components, with contrast measured live on the page.
- The layout prototypes, one per area: [Game sections](https://github.com/shahafashash/boardgames-app/tree/prototype/game-sections/docs/game-sections) (Ask, Rules, About), [app shell](https://github.com/shahafashash/boardgames-app/tree/prototype/app-shell/docs/app-shell) (shell, Tonight, Who are you?, Library), [Pick](https://github.com/shahafashash/boardgames-app/tree/prototype/pick/docs/pick) and [forms](https://github.com/shahafashash/boardgames-app/tree/prototype/forms/docs/forms). The components they add are specified below; the **Rendered in** table at the end of Components says where to see each one.

What the app says (labels, empty states, errors, confirmations) is in the [copy deck](docs/copy-deck.md). Where this file and a prototype disagree, this file wins.

## Overview

**Creative North Star: "The Player Aid"**

Every answer is a player aid: a die-cut reference card lying on the dark ground of the game table. A flat colour band across the top of the card names what kind of card it is and, for an answer, carries the verdict ("ANSWER · No."). The quoted Rule below is a numbered reference line with a page chip. A Member glances down, knows the card by its colour, reads the verdict in the band, trusts the numbered quote, and looks back up at the game.

The system is two materials and three colours. The materials are the **table** (ink blue at night, pale blue-grey by day) and the **card stock** the answers are printed on. The colours are the three section bands, **Ask amber, Rules teal and Pick coral**, and each one belongs to one section only. Everything outside those three sections is ink and stock. The world refuses the chat-bubble Thread and the flat white list; answers are objects on a table, not messages in a feed.

This is an Operate surface used mid-game, one-handed, with attention split. Ambition lives in the card's precision: the die-cut corner, the band, the numbered reference, the deal motion. Navigation and controls stay patterns a phone user already knows.

**Key Characteristics:**
- The die-cut card is the one container; its band is its identity.
- A section's colour owns its band, its tab, its primary button and its marks, and appears nowhere else.
- Bricolage Grotesque speaks for the card; Figtree does the reading.
- Light and dark are both designed, follow the device setting, and get equal care.
- One authored motion: a new card dealt onto the table while the last one tucks behind it.

## Colors

**Two materials, three section colours, one danger red, six Game hues.** Every value below passes WCAG 2.2 AA where it is used, measured on the rendered specimen (see the contrast table there).

### Primary
- **Ask Amber** (`ask`): the Ask section. Fills the answer band, the Ask tab, the send button and Ask's primary button. Ink text on it measures 8.08:1.
- **Rules Teal** (`rules`): the Rules section. Fills the Rule band, the Rules tab, the Sketch band, and the page chip's book icon. Ink on it measures 5.23:1.
- **Pick Coral** (`pick`): the Pick section. Fills the Picked band, the Spin button and the Pick nav icon. Moved from the sketch's `#E2574C` to `#E9665A`, because ink on the original measured 4.38:1, under AA. The new value measures 5.00:1.

Each section colour comes in three strengths, chosen by what it sits on:
- **Band fill** (`ask` / `rules` / `pick`): always under ink text.
- **Mark** (`*-mark-light`): an icon or rule on the light table. Dark mode uses the band fill itself.
- **Text** (`*-text`): the colour as text on card stock, in both modes.

### Neutral
- **Card Back Ink** (`ink`, `table-dark`): the night table and the text on every band. Also the neutral band (Tonight, Library, About, dialogs) with stock text on it.
- **Raised Ink** (`table-raised-dark`): fields, the name chip, inactive tabs. **Rail Ink** (`rail-dark`): the bottom bar and side rail.
- **Daylight Table** (`table-light`): the day table, a pale blue-grey tinted from the ink so the cards still read as lying on something. **Raised Daylight** (`table-raised-light`) and **Rail Daylight** (`rail-light`) follow the same roles.
- **Card Stock** (`stock-dark`, `stock-light`): the card face. A cool grey-white at night (`#EEF0F4`), whiter by day (`#FBFCFD`) so the card still lifts off the paler table. **Tucked Stock** (`stock-tucked-*`): the card behind.
- **Field lines** (`field-line-*`, `stock-field-line`): every input outline, at least 3:1 against what it sits on.

### Status
- **Danger Red** (`danger`): destructive buttons and the error card's band, with white text (6.54:1). Its text form (`danger-text`) is for "Flag as wrong" and field errors on stock; on the night table it lightens to `danger-mark-dark`.
- There are no success, warning or info colours. "May be out of date", "Asked before" and "Reconnecting" are banners tinted from their section or from ink, each with its own pictogram.

### Game monograms
Cobalt, Plum, Moss, Umber, Sky and Rose (`game-*`) give each Game a tile. The hue is picked by hashing the Game's name, so a Game keeps its colour everywhere. None is amber, teal or coral, so a monogram never reads as a section.

### Named Rules
**The One Section Rule.** A section colour appears only inside its own section. Amber anywhere outside Ask is a bug.

**The Ink On Bands Rule.** Text on a band is always ink, except the neutral band (stock text) and the danger band (white). Never put white on amber, teal or coral.

**The Two Materials Rule.** Every surface is either table or card stock. No third surface colour, no tinted card faces.

## Typography

**Display Font:** Bricolage Grotesque, self-hosted variable (with ui-sans-serif, system-ui)
**Body Font:** Figtree, self-hosted variable (with ui-sans-serif, system-ui)
**Sketch Font:** Shantell Sans, self-hosted (tldraw's own draw font)

**Character:** Bricolage is the printed card: compact and confident, with optical sizing, for bands, verdicts, titles and tabs. Figtree is the rulebook voice: open and calm for explanations, quotes, labels and buttons. A fixed rem scale at about a 1.2 ratio; nothing is fluid.

### Hierarchy
- **Display** (800, 2rem/32px, 1.05, −0.025em): the Game title at the top of a Game.
- **Verdict** (800, 1.875rem/30px, 1): the answer in the band ("No.", "Root").
- **Title** (700, 1.375rem/22px, 1.15): dialog titles, Rule titles in bands, empty-state headings.
- **Heading** (700, 1.125rem/18px, 1.2): list row titles, outline headings.
- **Label** (700, 1rem/16px): section tabs.
- **Band** (800, 0.8125rem/13px, +0.08em, uppercase): the card-kind word set inline before the verdict ("ANSWER ·", "RULE ·", "PICKED ·", "TONIGHT ·", "SKETCH ·").
- **Lead** (Figtree 500, 1.0625rem/17px, 1.42): the answer's explanation.
- **Body** (Figtree 400, 1rem/16px, 1.45): quotes, Rule text, dialog copy. 65–75ch at most.
- **Small** (Figtree 400, 0.875rem/14px, 1.4) and **Meta** (Figtree 600, 0.8125rem/13px, 1.35): Game facts, Rule paths, timestamps.
- **Button** (Figtree 700, 1rem/16px).

### Named Rules
**The Inline Kind Rule.** The band word sits on the verdict's baseline, before it. It is never a label stacked above a heading.

**The Verdict Rule.** A Verdict (see `GLOSSARY.md`) is at most about 3 words and 20 characters, so it is never truncated. In the band it is set at Verdict size up to about 12 characters, then at the smaller verdict size, on two lines at most; in a 48px ledger tile it is 17px on one line, then 13px on up to three lines, sized by character count. "Not covered" and "Depends" are set by the app. An answer with no Verdict shows the band word alone ("ANSWER") and the answer pictogram in its tile. (Decided in [Where does an answer's short verdict come from?](https://github.com/shahafashash/boardgames-app/issues/55).)

**The Sixteen Rule.** Inputs are never below 16px, so phones don't zoom on focus.

**The Tabular Pages Rule.** Page numbers, Rule numbers and timers use tabular figures.

## Layout

**Phone first.** One column, 16px gutters, cards full-width. The bottom bar (Tonight · Library · Pick, plus Now Playing while something is playing) sits under a follow-up dock in Ask.

**Tablet and laptop get their own layouts, not a stretched phone.** The bottom bar becomes a 232px side rail with the same four items, Now Playing under a "Now playing" divider. Inside a Game, wide screens split into two panes (for example the Rulebook outline beside the Rule or Thread). The pane layouts themselves are specified by the layout tickets.

**Breakpoints.** Below 900px: the phone layout (one pane, bottom bar), with content held to a 640px column on a portrait tablet. From 900px to 1279px: a 96px compact rail (pictogram over label) and two panes. From 1280px: the full 232px rail. Inside a Game the left pane is `clamp(400px, 44%, 580px)` and holds Ask or About; the right pane holds Rules. Rulebook review takes both panes: the outline on the left, the Rule and its page on the right. (Decided in [How do a Game's Ask, Rules and About sections lay out on phone and tablet?](https://github.com/shahafashash/boardgames-app/issues/43); prototype on branch `prototype/game-sections`.)

**Spacing** is a 4px grid: 4, 8, 12, 16, 20, 24, 32, 40, 56. Card padding is 16px vertical and 18px horizontal. Groups are tight (8–12px) and separations generous (24–40px), with more space above a heading than below it.

**Touch.** Every interactive element is at least 44×44px; full-size buttons are 48px tall.

## Elevation & Depth

Depth is a real drop shadow, because the cards are objects on a table. It is declared once per mode, never doubled with a border.

### Shadow Vocabulary
- **Tucked** (dark `0 6px 16px rgb(5 10 25 / .35)`; light `0 4px 10px rgb(22 32 58 / .14)`): the earlier card behind the current one, rotated −1.4°.
- **Card** (dark `0 18px 34px -8px rgb(3 7 20 / .65), 0 2px 4px rgb(3 7 20 / .4)`; light `0 14px 28px -10px rgb(22 32 58 / .30), 0 1px 3px rgb(22 32 58 / .16)`): every resting card.
- **Lifted** (dark `0 30px 60px -12px rgb(3 7 20 / .75), 0 4px 10px rgb(3 7 20 / .45)`; light `0 28px 56px -14px rgb(22 32 58 / .38), 0 3px 8px rgb(22 32 58 / .16)`): dialogs and the name-chip menu.

### Named Rules
**The Shadow Or Nothing Rule.** Cards take a shadow and never a border. Fields and outline buttons take a border and never a shadow.

## Shapes

- **Card** (18px): the die-cut corner, the world's signature. It is deliberately rounder than a generic card.
- **Tab** (14px top corners only): section tabs sit on a 3px edge in the active section's colour, like a tab cut into a card.
- **Control** (12px): buttons, fields, page chips, banners, list-row hover.
- **Tile** (10px): Game monograms, with a 1.5px inner die-line at 28% white.
- **Pill** (999px): only the name chip.

Inside a card, structure comes from a **2px dashed die-line** (`stock-rule`) that separates the answer from its quoted Rules, never from a nested box.

**Pictograms** are line icons drawn on a 24px grid at one 1.8px stroke, with round caps and joins, in the colour of the text beside them or the section's mark colour.

## Components

### Buttons
- **Shape:** 12px corners, 48px tall (44px in a card footer), 20px side padding, Figtree 700 16px.
- **Primary:** the section's band colour with ink text. Outside a section it is the inverse of the table: stock on the night table, ink on the day table.
- **Hover / Pressed:** hover lightens the band colour 16% toward white (it never darkens, which would drop ink contrast). Pressed adds a 3px inset shade and a 1px drop. Neutral and danger hovers darken instead.
- **Focus:** a 2px ring in the table's text colour, offset 2px.
- **Disabled:** raised-ink or tucked-stock fill with muted text and no colour.
- **Busy:** three pips bouncing in sequence before a verb in -ing form ("Asking", "Spinning", "Removing").
- **Secondary:** transparent with a 1.5px field-line outline. **Quiet:** text with a leading pictogram, no outline ("Rename", "Flag as wrong" in danger text).
- **Danger:** only inside a confirmation, never as a page's main action.

### Chips
- **Page chip:** an ink block with stock text and a teal book pictogram ("p. 12"), 44px tall, tabular figures. In a Thread it opens the cited Rule with its page (the right pane on wide screens, the Rules screen on the phone), pressed while that citation is open. In a Rule card's band it opens the page viewer. In list rows it shrinks to a 24px non-interactive **page tag**.
- **Toggle chip:** 44px tall, 10px corners, 1.5px field-line outline, Figtree 600 16px, an optional 16px leading pictogram. Pressed fills with the inverse (stock on night, ink on day; on a card, ink on stock) and sets `aria-pressed`. One component for every on/off choice: the Library's filters (Fits 5 · Under an hour · Rulebook ready, in a row that scrolls sideways), Pick's Time / Complexity / Mode chips, the forms' Modes, and Expansions in play. An **Expansion toggle** that is off has a dashed outline and muted text; one that can't be in play is disabled with a note below the row. The prototypes' 36px and 40px chips are raised to 44px.
- **Number chip:** a square 44px toggle chip with a Bricolage 700 17px tabular figure, for "Best with" (only numbers inside the player range).
- **Name chip:** a pill with the Member's avatar and name. It opens the menu: Rename, Not me, then Remove me in danger text below a divider.
- **Tag:** 24px, 7px corners, for statuses in rows ("Outline in review", "May be out of date"). A section tag (the verdict "No" in a Thread row) takes the band colour.

### Cards / Containers
- **Anatomy:** band (kind word + verdict or title, with an aside at the right), body, footer (source on the left, one action on the right).
- **Kinds:** Answer (Ask amber), Rule (Rules teal), Sketch (Rules teal), Picked (Pick coral), Tonight / Game / About / dialog (neutral ink band), error (danger band).
- **Tucked card:** an earlier exchange, a thin 8px band darkened 20% toward ink, two one-line summaries, rotated −1.4° behind the current card.
- **States:** *streaming* (band reads "ANSWER · Reading ▪▪▪" with an elapsed timer; words fade in with a band-coloured caret), *loading* (a skeleton of the coming card with a grey band), *error* (danger band, what happened, and a way back: "Ask again"), *flagged* (a danger banner above the card).
- **Never nested.** A card holds text, references, a Sketch canvas, fields or rows, but never another card.
- **Empty card:** a card-shaped dashed outline (2px, field-line) on the table with no fill and no shadow: a heading at Title size, one line, and at most two actions. Used for "Nothing playing yet", "No Pick open", "No Games yet" and every other empty state in the copy deck.
- **Now Playing card** (Tonight): neutral band "NOW PLAYING", the 64px monogram beside the name at Verdict size and "with Riverfolk · 2–4 players", then the Expansion toggles, then Open (primary) and Done playing.
- **Pick card** (Tonight): neutral band carrying the stage ("Vote open · 3 of 5 voted") with a coral Pick pictogram, the nominated Games as 28px monograms with names, a vote-progress strip (one 8px segment per present Member, filled in ink once voted) and one action that follows the stage.
- **Game card** (Library, wide screens): a neutral card dealt into the right pane: the 64px monogram and name, the facts, Expansions with Rulebook status, then Open and We're playing this.
- **Stage card** (Pick): a card per stage, dealt over the last. The earlier stage becomes a **tucked stage summary**: the tucked card with a 12px uppercase kind word and one summary line ("Table set · 5 players · up to 90 min"). It is a button; tapping it lifts it level to look back.
- **Name tab** (Who are you?): a stock card button at least 112px tall, the name at Verdict size bottom-left, "Here tonight" or "Not here yet" below it with an 8px dot. Two columns on the phone, three on a tablet. Hover lifts it 2px to the Lifted shadow. The **I'm new** tab is the same shape, dashed on the table with no fill; it deals the **Join card** (neutral band "NEW · Join the group", name field, Join) in its place.

### Rows

Rows sit in lists on the table or on a card, divided by a 1px line (`line` on the table, `stock-rule` on stock), never boxed. Each row is one button at least 68px tall, with 12px corners for hover (raised fill) and current (raised fill plus a 1.5px field-line inset).
- **Game row** (Library): the 44px monogram, the name (Heading, Bricolage 17px, one line), meta "2–4 players · 60–90 min · 3 Expansions", and the Rulebook status tag at the right; "Now Playing" with the live dot on the Game being played. Sticky letter headings (Bricolage 800 22px with a count) group the rows A–Z.
- **Ledger row** (Ask): a 64px **Verdict tile** (48px tall, amber, ink Verdict set by the Verdict Rule), the Question in Bricolage 700 16px over two lines at most, and meta (who, when, follow-ups, Expansions, marks), with a page tag at the right. The tile is outlined in amber while an answer is still coming, and outlined in danger when flagged. The open row tints 14% amber.
- **Nomination row** (Pick): the monogram, the name with the Expansion it needs, "players · time · who nominated it", and a 44px × to withdraw. Free places show as **slot rows**: a 44px dashed tile and a muted line.
- **Rank row** (Vote): the whole row is the button. Its trailing slot is empty and dashed until ranked, when a 44px ink **place token** ("1st", "2nd", "3rd") is dealt into it (160ms). Tapping again lifts it off.
- **Points bar:** after a Vote, a bar on each row's meta line grows to its points over about 1.5s: ink for the winner, muted for the rest, none at 0.
- **Fit row** (Tonight): a 64px outlined row (18px corners, `line` outline, no fill) with a big Bricolage 800 30px count ("20") and "Games fit the 5 of you". It opens the Library with Fits on.
- **Here row** (Tonight): 44px name pills on the raised fill (yours inverse), then a muted "Not here yet: …" line.
- **File row** (Rulebook import): a "PDF" tile, the file name, status ("Reading page 19 of 32", "Next, 4 pages") and a 4px progress line in the Rules mark colour.

### Inputs / Fields
- **Style:** 48px tall, 12px corners, 1.5px field-line outline (at least 3:1), raised fill on the table and white fill on a card. Labels in Figtree 600 14px above the field, hints in muted 13px below.
- **Focus:** the outline takes the section's mark colour plus a 3px soft ring of the same colour.
- **Error:** a danger outline, and an alert pictogram with a sentence that names the fix ("Use a number, like 40 or 40–70.").
- **Disabled:** dashed outline, no fill.
- **Search:** a magnifier pictogram inside the field's left edge.
- **The dock:** the Ask input. A 56px raised bar with 18px corners and a 44px band-coloured send button; the whole bar takes the focus ring. Typing filters the ledger; a clear button appears once there's text.
- **Stepper:** a tucked-stock (on a card) segment with − and + buttons (48px, 52px in Pick) around a Bricolage 800 28px tabular figure. At a limit the button disables. Unset shows a muted dash. A pair reads "2 to 5". In an error the segment takes a 1.5px danger inset.
- **Complexity weights:** five 52×56px segments in a tucked-stock tray, each with a pip that grows by 5px per step and its figure below; "1 Light" and "5 Heavy" label the ends. A radio group (`aria-checked`); the chosen one fills ink.
- **Minutes field:** a 9.5rem field with a Bricolage tabular figure and "min" set inside its right edge.
- **Fact row** (About): a set fact shows its label, value and a pencil; an unset one reads "Set play time". Tapping it opens it in place on a 16% ink-tinted row with its control and Done. One row is open at a time.
- **Name match:** under a name field, a tucked tray titled "Already in the Library" listing matching Games as 52px rows on the well colour, each with "Open ›".

### Navigation
- **Bottom bar (phone):** four items on the rail colour: pictogram over a 12px label. The active item is an inverse pill (stock on night, ink on day). Pick's pictogram is always coral. Now Playing shows the Game's monogram and a small amber live dot.
- **Side rail (tablet / laptop):** the same four items in a 232px column, with labels beside the pictograms.
- **Now Playing tab:** appears only while something is Now Playing (the bar has three items otherwise). It shows the Game's 26px monogram and name with a small live dot.
- **Phone top bar:** 44px back button, then a crumb (monogram + name, Bricolage 700 17px) once you've drilled into a Thread or a Rule; the full Game header otherwise. App-wide pages put the page title (Display) left and the name chip right.
- **Letter rail** (Library): a 44px column on the right edge of the index, A–Z in Bricolage 800 13px, letters with no Games dimmed. Tap jumps; dragging scrubs, and a big **letter card** (a stock card with the letter at 64px, rotated −3°) shows where you are. The find field is its accessible equivalent, so its 24–32px letter targets are allowed.
- **Section tabs (inside a Game):** Ask · Rules · About, each with its pictogram in its section's mark colour. The selected tab fills with the section colour, and a 3px edge in that colour runs under the row. About is neutral.

### Banners
Inline notices on the table: 12px corners, a 16% tint of the section colour (or of ink), a leading pictogram, a bold first phrase, and at most one action. Used for "Asked before", "May be out of date", "Flagged as wrong" and "Reconnecting". **Never a stripe down one side.**

### Dialogs
Native `<dialog>`, only for steps that need protected focus: confirmations (Remove me, Remove a Game or Expansion, We're playing this, Flag as wrong), the small forms (Rename, Add a Game), the Expansion sheet on wide screens, and the page viewer. The dialog is a neutral card lifted over a scrim (ink at 66% by night, 44% by day), dealt in with the deal motion. Cancel sits left of the action; Esc closes; focus returns to the opener.

### Sheet
The phone form of a longer dialog (Add an Expansion): a neutral card rising from the bottom edge with the deal motion, a 44px close × in its band, a body that scrolls on its own (up to 62% of the viewport), and the actions pinned at its foot above the safe area. Labels sit beside the controls in a 7.25rem column. From 900px it is a centred dialog.

### Page sheet and page viewer
- **Page sheet:** under a Rule card, the printed page on the table: a header "Page 12" with a book pictogram, then 44px previous / next / full-screen icon buttons, and the scan at full width with its own aspect ratio. Paging shows neighbouring pages and adds "Back to p. 12"; the Rule card above doesn't change.
- **Page viewer:** a native `<dialog>` covering the viewport at every width. The page lies as a card (Card shadow, no corner rounding on the scan) on the table colour. A top strip reads "Law of Root · p. 12 of 32" with Close; a cited page adds a teal "Cited" tag. It opens fitted to width. Pinch zooms and pans and double-tap toggles fit and 2×; from 900px + / − / Fit buttons sit in the strip and Ctrl + wheel zooms. Previous and next sit in a bottom bar on the phone (in the strip on wide screens), stay inside the page's document, and disable at its ends. Swipe pages only when fitted; ← → page on a keyboard. The open page is in the URL, so back closes it, as do Close and Esc. The scan is never filtered or dimmed in dark mode. Loading is a skeleton at the scan's ratio; failure is the error card. (Decided in [How does a Rulebook page open from a page chip?](https://github.com/shahafashash/boardgames-app/issues/58).)

### The Wheel
A printed cardboard dial on a stock card: equal segments in each nominated Game's monogram colour with white initials (Bricolage 800 26px), separated by 3px stock lines, an ink rim, an ink arrow and a coral hub. A legend below names the Games. Up to 300px wide on the phone, 400px on wide screens. The server decides the landing and every phone plays the same spin: about four turns, fast then settling, over 2.8s. On landing the other segments fade toward stock and the winner's segment lifts outward with a shadow; about a second later the Picked card is dealt. Reduced motion: no spin, the arrow appears on the result. (The glossary's word is Wheel; never call it a spinner in copy.)

### The Sketch frame
A card with a Rules-teal band ("SKETCH · Clearing"). The canvas is a white well with 12px corners inside the card, the same in both modes, with an expand button at its top right and a caption below. tldraw keeps its **draw** dash, Shantell Sans and its shapes, recoloured:

| tldraw colour | Stroke | Semi fill | Role |
|---|---|---|---|
| black | ink `#16203A` | n/a | labels, titles, outlines |
| grey | `#7A84A0` | `#DEE2EA` | zones, dashed groups |
| green, light-green | `#1C7D75` | teal at 16% | the thing the Rule is about |
| red, light-red | `#B4372D` | coral at 28% | pieces, warnings |
| orange, yellow | `#9F6209` | amber at 25% | highlights, resources |
| violet | `#8E57B0` | plum at 16% | a second group |
| blue | `#4469CF` | cobalt at 16% | a third group |

### Game monogram
A 44px tile (28px in nav, 64px on a Picked card) in the Game's hue, with white Bricolage 800 initials at 20px and up (large text, so 3:1 is the bar). The initials are the first letters of the first two words, skipping "the", "of", "a", "an" and "and" ("SS" for Slay the Spire); a one-word name gives its first two letters ("Ro").

### Rendered in

| Component | Prototype · screen |
|---|---|
| Base components, every state card | design-system specimen |
| Ledger row, Verdict tile, page chip states, page sheet, file row, review actions | Game sections · `#s=ask`, `#s=thread-states`, `#s=rule`, `#s=importing`, `#s=review-rule` |
| Now Playing card, Pick card, fit row, Here row, empty card | app shell · `#s=tonight`, `#s=tonight-quiet` |
| Name tab, Join card | app shell · `#s=arrive`, `#s=arrive-new` |
| Game row, letter rail, letter card, toggle chips (filters), Game card | app shell · `#s=library`, `#s=library-fits`, `#s=game-wide` |
| Stage card, tucked stage summary, stepper, nomination and slot rows, the Wheel, rank row, place token, points bar | Pick · `#s=pick-table`, `#s=pick-nom`, `#s=pick-peek`, `#s=pick-wheel-landed`, `#s=pick-vote`, `#s=pick-picked-vote` |
| Add a Game dialog, name match, fact row, sheet, complexity weights, minutes field, number chips | forms · `#s=add-match`, `#s=edit`, `#s=exp-filled` (variants C and B) |
| Page viewer | not prototyped: built from this spec and the page sheet |

The specimen is not extended with these: each is shown in the layout prototype that decided it, and the build adds a living component page (see the build order).

### Motion
- **Tokens:** press 120ms, fast 160ms, base 220ms, deal 340ms, all on ease-out `cubic-bezier(.16,1,.3,1)`.
- **The deal:** a new card rises 28px, turning from 2.2° to 0 and scaling from 0.98, over 340ms. The previous card tucks behind it. Dialogs use the same motion.
- **Streaming:** each word fades in from a 3px blur over 220ms; the caret blinks in the band colour.
- **Pick:** stage cards use the deal; the place token deals in over 160ms; points bars grow over about 1.5s; the Wheel's spin is described under The Wheel.
- **Reduced motion:** everything snaps to its end state; streaming words appear without the fade; the skeleton sheen and the caret blink stop.

## Do's and Don'ts

### Do:
- **Do** let the band carry the verdict: the answer is readable from the band alone.
- **Do** keep each section colour inside its section: amber for Ask, teal for Rules, coral for Pick.
- **Do** quote Rules as numbered reference lines with a page chip below a dashed die-line.
- **Do** give every state a card: streaming, loading, error and empty are designed, not spinners.
- **Do** design light and dark together, and check contrast on the render in both.
- **Do** keep touch targets at least 44px and inputs at least 16px.

### Don't:
- **Don't** use chat bubbles for a Thread or a flat white list for answers.
- **Don't** put white text on amber, teal or coral.
- **Don't** nest cards, or border a card that already has a shadow.
- **Don't** stack the band word above a heading as an eyebrow; it sits inline before the verdict.
- **Don't** use a coloured stripe down one side of anything.
- **Don't** add success, warning or info colours; use a tinted banner with its pictogram.
- **Don't** give a Game a section colour for its monogram.
