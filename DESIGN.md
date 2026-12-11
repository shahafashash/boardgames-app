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

The visual source of truth for every screen is the [design-system specimen](https://github.com/shahafashash/boardgames-app/blob/prototype/design-system/docs/design-system/specimen.html) on branch `prototype/design-system`. This file holds the rules and tokens; the specimen shows them rendered, in both modes, with contrast measured live on the page.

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

**Phone first.** One column, 16px gutters, cards full-width. The bottom bar (Tonight · Library · Pick · Now Playing) sits under a follow-up dock in Ask.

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
- **Page chip:** an ink block with stock text and a teal book pictogram ("p. 12"), 44px tall, tabular figures. It opens the page image. In list rows it shrinks to a 24px non-interactive **page tag**.
- **Name chip:** a pill with the Member's avatar and name. It opens the menu: Rename, Not me, then Remove me in danger text below a divider.
- **Tag:** 24px, 7px corners, for statuses in rows ("Outline in review", "May be out of date"). A section tag (the verdict "No" in a Thread row) takes the band colour.

### Cards / Containers
- **Anatomy:** band (kind word + verdict or title, with an aside at the right), body, footer (source on the left, one action on the right).
- **Kinds:** Answer (Ask amber), Rule (Rules teal), Sketch (Rules teal), Picked (Pick coral), Tonight / Game / About / dialog (neutral ink band), error (danger band).
- **Tucked card:** an earlier exchange, a thin 8px band darkened 20% toward ink, two one-line summaries, rotated −1.4° behind the current card.
- **States:** *streaming* (band reads "ANSWER · Reading ▪▪▪" with an elapsed timer; words fade in with a band-coloured caret), *loading* (a skeleton of the coming card with a grey band), *error* (danger band, what happened, and a way back: "Ask again"), *flagged* (a danger banner above the card).
- **Never nested.** A card holds text, references, a Sketch canvas, fields or rows, but never another card.

### Inputs / Fields
- **Style:** 48px tall, 12px corners, 1.5px field-line outline (at least 3:1), raised fill on the table and white fill on a card. Labels in Figtree 600 14px above the field, hints in muted 13px below.
- **Focus:** the outline takes the section's mark colour plus a 3px soft ring of the same colour.
- **Error:** a danger outline, and an alert pictogram with a sentence that names the fix ("Use a number, like 40 or 40–70.").
- **Disabled:** dashed outline, no fill.
- **Search:** a magnifier pictogram inside the field's left edge.
- **The dock:** the Ask input. A 56px raised bar with 18px corners and a 44px band-coloured send button; the whole bar takes the focus ring.

### Navigation
- **Bottom bar (phone):** four items on the rail colour: pictogram over a 12px label. The active item is an inverse pill (stock on night, ink on day). Pick's pictogram is always coral. Now Playing shows the Game's monogram and a small amber live dot.
- **Side rail (tablet / laptop):** the same four items in a 232px column, with labels beside the pictograms.
- **Section tabs (inside a Game):** Ask · Rules · About, each with its pictogram in its section's mark colour. The selected tab fills with the section colour, and a 3px edge in that colour runs under the row. About is neutral.

### Banners
Inline notices on the table: 12px corners, a 16% tint of the section colour (or of ink), a leading pictogram, a bold first phrase, and at most one action. Used for "Asked before", "May be out of date", "Flagged as wrong" and "Reconnecting". **Never a stripe down one side.**

### Dialogs
Native `<dialog>`, only for confirmations that need protected focus (Remove me, Rename, destructive Library actions). The dialog is a neutral card lifted over a scrim (ink at 66% by night, 44% by day), dealt in with the deal motion. Cancel sits left of the action; Esc closes; focus returns to the opener.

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

### Motion
- **Tokens:** press 120ms, fast 160ms, base 220ms, deal 340ms, all on ease-out `cubic-bezier(.16,1,.3,1)`.
- **The deal:** a new card rises 28px, turning from 2.2° to 0 and scaling from 0.98, over 340ms. The previous card tucks behind it. Dialogs use the same motion.
- **Streaming:** each word fades in from a 3px blur over 220ms; the caret blinks in the band colour.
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
