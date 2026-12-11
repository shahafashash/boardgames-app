# Prototype: the Game and Expansion forms (throwaway, never merge)

For [How do the Game and Expansion forms lay out as screens?](https://github.com/shahafashash/boardgames-app/issues/57), on the map [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). Built on the app shell prototype (`prototype/app-shell`), with its Library and Game screens around the forms.

Run: `python3 -m http.server 4430 --directory docs/forms`, then open http://localhost:4430. Resize below 900 px for the phone.

The bar at the bottom switches **screens** (‹ ›, or the arrow keys), **variants** (A / B / C) and the theme. URLs keep both: `#s=edit&v=B&theme=light`.

## Variants

- **A · Dealt card.** The form is a card dealt onto the table. On the phone it is its own screen, with ✕ and a sticky save bar. On wide screens it takes the pane it changes: the Library's right pane to add, About's pane to edit.
- **B · Sheet.** The form slides up over what you were doing: a bottom sheet on the phone, a dialog on wide screens. Labels sit beside the controls, so it is denser.
- **C · Fact by fact.** Adding asks only for what's required (name and players; for an Expansion, the name). Every other fact is set in place on the Game's card: tap "Set play time" or a fact's pencil, change it, and Done.

All three share the controls: steppers for players, number chips for best-with (limited to the player range), a minutes field, five complexity weights, and Mode chips. An Expansion's fields start at "No change" and show Root's value. Typing a name already in the Library offers to open that Game. After adding, the new Game opens with "Attach the Rulebook" as the next step.

## Screens

Add a Game (empty, a name already in the Library, filled in, saved with nothing filled in) · Added · Edit Root · Add an Expansion to Root (empty, filled in).
