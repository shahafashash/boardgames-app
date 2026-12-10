# Visual world: The Player Aid

The prototype for [Which visual world does the app take?](https://github.com/shahafashash/boardgames-app/issues/41), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). This is a throwaway branch: never merge it.

## The round

I ran `/impeccable` new-work for a replacement world in Operate mode. The roll was `concept-seed --scope direction --mode operate` (seed reference `seed:8bbf93e6bcbd7223`).

Five directions were each sketched as the same phone screen (Ask on Slay the Spire, a ruling arriving mid-game) and presented on impeccable's decision page. The cards and their verdicts are in `decision-round.json`. Each sketch is in `sketches/` as HTML plus a PNG render, and `all-directions.png` shows them side by side.

| Card | Kind | Result |
|---|---|---|
| The Scorepad: teal spot print, pencil marks, a highlighter on the deciding Rule | assigned by the roll | not chosen |
| **The Player Aid: answers as die-cut reference cards on an ink-blue table** | impeccable's pick | **chosen** |
| Night Chart: navy, chalk type, a night-red ring on the deciding Rule | challenger, competitive | not chosen |
| The Lexicon: reference-work serif, guide words, colour only in plates | challenger, competitive | not chosen |
| The category standard: a clean neutral app | standing exit | not chosen |
| Title Wall, Guide Map, Mixtape J-Card, Type Specimen | challengers, declined | shown demoted |

The user chose **The Player Aid** with no steer.

## Direction contract

- **THESIS:** Every answer is a player aid: a die-cut reference card lying on the table's dark ground. Its colour band names what kind of card it is and carries the verdict. The direction refuses both the chat-bubble Thread and the flat white list.
- **OWN-WORLD:**
  - **Ground:** ink blue `#16203A`, a card back.
  - **Cards:** cool card stock `#EEF0F4`, with 18 px die-cut corners and one soft drop shadow.
  - **Section bands:** flat colour. Each section's colour owns its cards, its tab and its primary action:
    - Ask: amber `#F2A93B`
    - Rules: teal `#2BA39A`
    - Pick: coral `#E2574C`
  - **Pictograms:** line icons at one stroke weight.
  - **Type:** Bricolage Grotesque for bands, verdicts and titles; Figtree for body text. Both are self-hosted.
- **STORY:** A Member glances down, knows what kind of card it is by its colour, reads the verdict in the band, trusts the numbered quote and its page chip, and looks back up at the game.
- **FIRST VIEWPORT** (phone, Ask on the Now Playing Game):
  - The name chip at the top right, then the Game title with "with: base game", then the Ask · Rules · About tabs, with Ask in amber.
  - The earlier exchange is a smaller, dimmer card tucked behind the answer.
  - The answer card dominates. It has an amber band reading "ANSWER · No.", the asker and their Question, the explanation, the quoted Rule numbered "1" with a "p. 12" chip, then "From the Rulebook" and Flag as wrong.
  - The follow-up input with an amber send button sits just above the 4-tab bar (Tonight · Library · Pick · Slay the Spire).
- **FORM:** The Player Aid, my grounded candidate #1 (impeccable's pick), `seed:8bbf93e6bcbd7223`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Left for the design system ticket

These are deliberately not settled by this sketch:

- **Light mode.** The sketch is dark-first. Light needs its own table ground with the same card stock and bands, and it must be designed, not inverted.
- **Bands beyond the sketch.** How the Ask, Rules and Pick bands extend to Tonight, the Library cards, About, forms and states.
- **Fonts.** The faces are self-hosted copies of the Google Fonts used in the sketch.
- **Contrast.** Contrast was not measured on a render: amber with ink text, slate on blue, and the band colours as text all need checking against WCAG 2.2 AA.
