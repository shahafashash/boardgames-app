# Design system: The Player Aid

The prototype for [Which tokens and components make up the design system?](https://github.com/shahafashash/boardgames-app/issues/42), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). This is a throwaway branch: never merge it. `DESIGN.md` at this branch's root holds the tokens and rules; this folder holds the specimen that shows them.

## Open it

```sh
python3 -m http.server 4417 --directory docs/design-system
# then open http://localhost:4417/specimen.html
```

The black bar at the bottom switches between System, Light and Dark. `?theme=light` or `?theme=dark` pins a mode.

## What's in it

- **The table, both modes:** the Ask screen built from the components, in dark and light, side by side.
- **Colour:** materials, section colours in their three strengths (band fill, mark, text), status and Game monogram hues, and a contrast table measured live on the page for both modes.
- **Type, space, shape, depth and motion**, including the signature motion: a card dealt onto the table ("Deal again").
- **Components with their states:** buttons, inputs and the Ask dock, section tabs, bottom bar, side rail, name chip and menu, Game monograms, list rows, cards (Answer, Rule, Picked, neutral, tucked), streaming / loading / error / empty states, banners, dialogs (a real `<dialog>` opens), and the Sketch frame with the tldraw colour mapping.

## The round

| Question | Options shown | Chosen |
|---|---|---|
| Colour outside Ask, Rules and Pick | neutral ink band; a fourth colour for Tonight | **Neutral ink band** |
| Sketch look | hand-drawn inside a card; crisp lines | **Hand-drawn inside a Rules card, recoloured** |
| Game recognition without box art | colour monogram tile; name only; defer | **Colour monogram tile** |
| Light mode | A Daylight table; B Ink rails; C Printed sheet | **A · Daylight table** |

`captures/light-options.png` shows the four modes side by side. B and C are in this branch's history (commit `fe24580`) and were removed from the final specimen.

## Contrast

Every pair the system uses passes WCAG 2.2 AA in both modes, measured on the rendered page (the specimen's own table) and by a pass over every rendered text node at 390 px and 1280 px. Fixes the measurement forced:

- Pick coral moved from the sketch's `#E2574C` to `#E9665A`: ink on the original measured 4.38:1.
- Section colours used as icons or text get their own strengths: band fill, `*-mark` on the table, `*-text` on card stock.
- Button hover lightens toward white instead of darkening, which dropped teal and coral below 4.5:1.
- No translucent text on bands, which had dropped the band aside to 4.3:1.
- Rule numbers on the table use their own colour (`rules-numeral`).

## Captures

`captures/` holds full-page renders at 1280 px and 390 px in both modes, the side-by-side of the two modes, and the light-option comparison. The flat Figma review-board captures (light and dark, desktop) are in [Game Night Companion · UI review board](https://www.figma.com/design/vqA0pzWeT3AF5m78LwrTXj).
