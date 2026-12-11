# Layout prototype: the shell, Tonight, Who are you? and Library

The prototype for [How do the shell, Tonight, Who are you? and Library lay out on phone and tablet?](https://github.com/shahafashash/boardgames-app/issues/53), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). This is a throwaway branch, so never merge it.

- It's built from the [design system](https://github.com/shahafashash/boardgames-app/blob/prototype/design-system/DESIGN.md). `system.css` is the specimen's CSS, copied unchanged.
- It follows the navigation decided in [How is the app navigated?](https://github.com/shahafashash/boardgames-app/issues/40).
- It shares the breakpoints and Game header with the [Game sections prototype](https://github.com/shahafashash/boardgames-app/tree/prototype/game-sections/docs/game-sections).

## Open it

```sh
python3 -m http.server 4430 --directory docs/app-shell
# then open http://localhost:4430/
```

Resize the window to switch layouts:
- Below 900 px: the phone layout, with a bottom bar.
- 900–1279 px: a 96 px compact rail.
- 1280 px and up: the full rail.

The black bar is prototype chrome, not part of the design. It switches screens (← → also work) and the theme (Auto / Light / Dark). Every screen has a link, for example `#s=library-fits&theme=light`. Add `&cap=1` to hide the bar.

Everything is clickable:
- Name tabs sign you in, and "I'm new" opens the join card.
- The name chip opens its menu: Rename, Not me and Remove me.
- On Tonight, Expansions toggle in and out of play, "Done playing" clears Now Playing, and the fit row opens the filtered Library.
- In the Library, the find field and filter chips filter the index, and the letter rail jumps or scrubs when you drag it.
- A Library row opens the Game. On the phone it gets its own screen; on wide screens it is dealt into the right pane.
- "We're playing this" opens the Now Playing confirmation.

## What it decides

**Structure: the card catalogue.** It was chosen from three sketched structures. The other two were:
- *Who's here decides*: the headcount leads Tonight and filters the Library.
- *Tonight's scoresheet*: a timed log of the evening and a table-style Library. Dropped because the app keeps no such log.

**Shell**
- On the phone, a bottom bar: Tonight · Library · Pick, plus the Now Playing tab. That tab shows the Game's monogram and name, and only appears while something is Now Playing.
- On wide screens, a left rail with the same items under a "Now playing" divider. Your name chip sits at the foot of the rail.
- On the phone, your name chip is in the top right of every app-wide page.
- The chip's menu has a header (your name, "Here tonight · on this phone"), then Rename, Not me and Remove me….
  - Remove me confirms first. Your Threads stay under your name.
  - Rename is a small dialog.
  - Not me goes back to Who are you?.
- Pick's coral is only on its nav icon. Everything app-wide uses the neutral ink band.

**Who are you?**
- A full screen with no shell: you can't navigate until you've picked a name.
- Big stock-card name tabs (2 columns on the phone, 3 on a tablet), each marked "Here tonight" or "Not here yet".
- The "I'm new" tab is dashed. Tapping it deals a Join card in place: name field + Join.
- A footnote says plainly that anyone can pick any name.

**Tonight: the table at a glance**
- **Now Playing card:** the monogram, the name, "with Riverfolk · 2–4 players", and the Expansions as in-play toggles. Expansions without a ready Rulebook show disabled, with a note. Actions: Open Root (opens the Game) and Done playing.
- **Fit row:** "20 Games fit the 5 of you" opens the Library with the Fits filter on.
- **Pick card:** the stage in the band ("Vote open · 3 of 5 voted"), the nominated Games as monograms, a vote-progress strip, and a Vote action.
- **Here tonight:** present Members as name pills (yours inverted), then "Not here yet: …".
- **Nothing playing and no Pick:** a dashed empty card, "Nothing on the table yet", with Start a Pick and Open the Library. The Now Playing tab disappears from the bar.
- **On wide screens:** two columns. Now Playing and the fit row on the left; Pick and Here tonight on the right. From 900 to 1279 px the columns stack.

**Library: an A–Z card drawer**
- The header has the title and count, a find field and Add a Game.
- Three filter chips:
  - **Fits 5**: tonight's headcount.
  - **Under an hour**.
  - **Rulebook ready**.
- The index is A–Z only, because the index is the sort. Sticky letter headings carry a count.
- Each row has the monogram, the name, "2–4 players · 60–90 min · 3 Expansions", the Rulebook status (Ready / Needs review / No Rulebook), and "Now Playing" on the Game being played.
- **Letter rail:** a letter rail on the right edge. Tap a letter to jump, or drag to scrub; while you drag, a big letter card shows where you are. Letters with no Games are dimmed. The find field is the accessible equivalent for its small targets.
- **Empty states:**
  - The filters hide a match: the card names the Game and why it's hidden ("It runs 240–480 min"), with Clear filters.
  - No Game has that name: Add "Carcassonne".
  - No Games yet: Add a Game.
- The Host's "download answers flagged as wrong" stays as a quiet footer line.
- **Wide screens:** the index is the left pane, `clamp(400px, 44%, 580px)`. Opening a row deals that Game's About card into the right pane: facts, Expansions with status, Open, and We're playing this.

**Setting Now Playing**
- "We're playing this" lives in the Game header, under the name, in all three sections. While the Game is Now Playing, that line reads "Now playing with Riverfolk" instead (as in the Game sections prototype).
- On wide screens, the Library's Game card carries the same button.
- It opens a confirmation:
  - What changes for everyone.
  - The Expansions in play, with the ready ones pre-selected.
  - "This replaces Root with Riverfolk" when another Game is playing.
  - The action: "We're playing Wingspan".
- Setting it by hand leaves an open Pick alone. A Pick's winner sets it automatically ([Now Playing: the Game the group is playing right now](https://github.com/shahafashash/boardgames-app/issues/51)).

## Content

Members, the Library, the Pick and Game details are made up. Box values are approximate.

## Captures

The captures aren't committed. The resolution comment on the issue links the Figma review board.
