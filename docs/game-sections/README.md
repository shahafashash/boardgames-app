# Layout prototype: a Game's Ask, Rules and About

The prototype for [How do a Game's Ask, Rules and About sections lay out on phone and tablet?](https://github.com/shahafashash/boardgames-app/issues/43), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). This is a throwaway branch: never merge it. It is built from the [design system](https://github.com/shahafashash/boardgames-app/blob/prototype/design-system/DESIGN.md) (`system.css` is the specimen's CSS, copied unchanged) and follows the navigation in [How is the app navigated?](https://github.com/shahafashash/boardgames-app/issues/40).

## Open it

```sh
python3 -m http.server 4420 --directory docs/game-sections
# then open http://localhost:4420/
```

Resize the window: below 900 px it is the phone layout; from 900 px it is the tablet/laptop layout. The black bar switches screens (← → also work), Auto / Light / Dark, and how a Thread stacks (Scroll / Deck). Every screen has a link, for example `#s=thread&theme=light&thread=deck`. Add `&cap=1` to hide the bar.

Everything is clickable: ledger rows open Threads, page chips open the Rule and its page, typing in the Ask dock filters the ledger, typing in Rules search filters the Rules, chapters fold, and Remove opens the confirmation.

## What it decides

**Structure: the Verdict ledger**, chosen from three sketched structures. The other two were *Rules come to you*, where a citation lifts a sheet over the Thread, and *The page is the proof*, where every Rule opens on its printed page. The sketches are in `.impeccable/mocks/decision/` on the machine that ran the round. They aren't committed.

- **Ask opens on the group's verdicts.** "Asked before" is the home of Ask: one row per Thread, led by its verdict in an amber tile, with who asked, when, follow-ups, Expansions, the page tag, and a flag or "may be out of date" mark. Typing in the dock filters the rows live. With no match, it invites you to send the Question.
- **Phone:** a full Game header on the ledger, which compacts to back + monogram + name once you drill into a Thread or a Rule. The section tabs stay visible. The dock and the Expansions in play sit above the bottom bar. A page chip opens the Rule in Rules, and back returns to the Thread.
- **Tablet and laptop:** a side rail; the left pane holds Ask (or About), the right pane holds Rules. The dock moves to the top of the left pane. Opening a ledger row expands it in place into the Thread, and the right pane opens the cited Rule with its page. The pressed page chip shows which citation is open.
- **Breakpoints:** phone layout below 900 px. From 900 to 1279 px, a 96 px compact rail (icon over label). From 1280 px, the full 232 px rail. The left pane is `clamp(400px, 44%, 580px)`.
- **The wait:** the Answer card deals in at once with "Reading" in its band, a live timer, and the steps (searched, reading which Rules, writing) as the statuses arrive. Words then stream in. When others are ahead, a grey-band card shows who is being answered first.
- **Answer states:** may be out of date (with Re-ask), not covered (Closest Rules + Not from the Rulebook), a Question back, flagged as wrong, and didn't finish (Ask again). Each is a banner or a band, never a new colour.
- **Rules:** search above the outline, with the Rulebook's documents as tags. Results show the matching sentence highlighted. A Rule is a teal card with its text and Cited by / Refers to links. Its printed page sits below it, with previous / next / full-screen controls.
- **Import and review:** attach PDFs (drop zone), importing progress per PDF, then review. On phone, review is the outline; a Rule opens with Fix path, Merge, Split and Delete above its page. On wide screens, review takes the whole Game: the outline on the left, the page and actions on the right. Accept outline sits above the outline, and Rename a heading folds away.
- **About:** the Now Playing strip (Done playing), a neutral About card with the facts grid and Edit, Expansions with their Rulebook status, the Rulebook, and Remove, which opens a confirmation listing what goes with the Game.
- **No Rulebook yet:** Ask shows an empty state that sends you to Rules to attach or review.

Thread depth (Scroll vs Deck) is a toggle so you can judge it in place.

## Content

Rule text and the page images are from the *Law of Root* PDF in the repo (pages 3–6, rendered with pypdfium2 at 1.6×). Members, Threads, answers and the Riverfolk / Underworld / Marauder details are illustrative.

## Captures

The captures aren't committed. The resolution comment on the issue links the Figma review board.
