# Layout prototype: Pick (nominations, the Wheel, the Vote)

The prototype for [How do Pick's nominations, Wheel and Vote lay out on phone and tablet?](https://github.com/shahafashash/boardgames-app/issues/54), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37). This is a throwaway branch, so never merge it.

- It's built on the [app-shell prototype](https://github.com/shahafashash/boardgames-app/tree/prototype/app-shell/docs/app-shell), copied here: the same shell, Tonight and Library, with Pick filled in.
- `system.css` is the [design system](https://github.com/shahafashash/boardgames-app/blob/prototype/design-system/DESIGN.md) specimen's CSS, unchanged.
- Pick lives in `pick.js` and `pick.css`. `app.js` only mounts it.

## Open it

```sh
python3 -m http.server 4431 --directory docs/pick
# then open http://localhost:4431/
```

Resize the window to switch layouts:
- Below 900 px: the phone layout, with a bottom bar.
- 900–1279 px: a 96 px compact rail.
- 1280 px and up: the full rail.

The black bar is prototype chrome, not part of the design. It switches screens (← → also work) and the theme (Auto / Light / Dark). Every state has a link, for example `#s=pick-vote&theme=light`. Add `&cap=1` to hide the bar; it also plays the spin as reduced motion does.

Everything is clickable, from "Start a Pick" to "Done with this Pick":
- Set the table: the stepper and chips change the live "N Games fit" count.
- Nominate from the Games that fit, withdraw with ×, then Spin the Wheel or Start a Vote (pick a timer).
- The Wheel plays its spin, lands, and deals the Picked card. The winner becomes Now Playing: watch the bottom bar.
- In the Vote, tap your favourite Game first, then your next two (tap again to lift a place off), send, then "Close the Vote now". The timer counts down and closes the Vote at 0:00.
- Tap the tucked card to look back at the table and the nominations.
- Screens marked "(everyone else)" are Avi's phone: only Dana, who started the Pick, sets the table, starts and closes.

## What it decides

**Structure: one card per stage.** It was chosen from three sketched structures. The other two were:
- *The Pick ledger*: one ruled card whose Game rows carry the whole Pick, with the Wheel as a highlight running down the rows. Its idea that the Vote's points fill the same Game rows was kept.
- *Pick lives on Tonight*: no Pick page, with sheets over Tonight. Dropped: Tonight gets crowded, and sheets stacked over sheets are hard to follow during a Vote.

**The stack**
- A new card is dealt only when the stage changes. Taps inside a card (chips, nominations, ranking) keep your scroll position and focus.
- Each stage is a card dealt onto the table with the design system's deal motion: Set the table → Nominate → the Wheel or the Vote → Picked.
- The earlier stage tucks behind the current card with a one-line summary ("Table set · 5 players · up to 90 min", "Nominated · 4 Games · …", "Vote · 4 of 5 voted · closed by Dana").
- Tapping the tucked card looks back: who set the table and how, and who nominated what. Then "Back to the Vote".
- The page title says who started the Pick.

**0 · No Pick open**: a dashed empty card, "No Pick open". It explains the steps in one line, notes that the winner replaces the Game that is Now Playing, and offers Start a Pick (coral).

**1 · Set the table** (the starter only)
- A Players stepper, starting at tonight's headcount ("Everyone here tonight").
- Chips for "Time we have" (Any · 30 min · 1 hour · 90 min · 2 hours), Complexity (Any · Light · Medium · Heavy) and Mode (Competitive · Co-op · Solo; any if none).
- A live "17 Games fit" count beside "Open nominations". On wide screens the Games that fit update in the right pane as you tap.
- Everyone else sees "Dana is setting the table" with empty rows: "You can nominate as soon as they're set."
- Note: the time and complexity chips are presets over the server's free values (minutes, a 1–5 range). That's a UI simplification, not new behaviour.

**2 · Nominate**
- The card: "NOMINATE · 4 of 6 on the table". Each row has the monogram, the name (with the Expansion it needs, e.g. "Root with Riverfolk" for 5–6 players), players · time · who nominated it, and × to withdraw.
- A dashed slot row shows how many more can go on. With none yet: "Nothing nominated yet" and "If nobody nominates, the app suggests up to 6".
- The Games that fit sit under the card on the table (the right pane on wide screens), each with Nominate. Nominated ones show ✓ Nominated. At 6: "6 nominated: withdraw one to swap", and Nominate is disabled.
- The starter's foot: **Spin the Wheel** (coral) and **Start a Vote**. Start a Vote opens a timer choice in place (None · 2 · 5 · 10 min), then "Start the Vote". No dialog.
- Everyone else: "Dana starts the Wheel or a Vote when the group is ready."
- Nothing fits: "No Game fits 5 players · up to 30 min · heavy complexity". It names the filter that ruled out the most and offers its one-tap loosening ("Drop the time limit · 6 fit"). Everyone else sees "Dana can loosen it".
- Error: a danger banner above the stack, "Your nomination didn't reach the Host's laptop. Check you're on the house Wi-Fi, then try again", with Try again.

**3a · The Wheel**
- A cardboard board-game spinner, not a casino wheel: equal segments in each Game's monogram colour, with the initials, an ink arrow and a coral hub. A legend under it names the Games.
- The server decides the landing. Every phone plays the same spin: about four turns that start fast and settle slowly over 2.8 s.
- It lands in place: the other segments fade toward the card stock, and the winner's segment lifts off the board (a small shift outward with a shadow). The band reads "Landed on Heat: Pedal to the Metal". About a second later the Picked card is dealt.
- Reduced motion: no spin. The arrow appears on the landing and the result follows.
- On wide screens the spinner grows to 400 px, and the right pane lists who's here.

**3b · The Vote**
- "VOTE · Rank your top 3", with the timer in the band. "Tap your favourite first, then your next two. 1st gets 3 points, 2nd 2, 3rd 1."
- Tap to rank: each Game row is one button. Tapping it deals the next free place (1st, then 2nd, then 3rd) as a single ink token in the row's trailing slot, and tapping again lifts it off. Unranked rows show an empty dashed slot. It is not a grid of radio buttons.
- The button counts down ("Rank 1 more") until it reads "Send my ranking". After sending: "Your ranking is in", the tokens lock, and "Change my vote" unlocks them until the Vote closes.
- Progress: a strip with one segment per present Member and "3 of 5 voted · waiting for you and Tamar". On your own phone your name is always "you". Tap it for who has voted (on wide screens this is the right pane).
- When the Vote closes, the same card reads "Counting the points": for about 1.5 s the points grow on the same Game rows (a bar on each row's "N points" line, the winner's in ink). Then the Picked card is dealt.
- The starter gets "Close the Vote now".

**4 · Picked**
- The coral card: "PICKED · Heat: Pedal to the Metal", the large monogram, "● Now Playing for everyone" (with the Expansion if one is needed), and "replaces Root" when another Game was playing.
- After a Vote: the same Game rows with their points, a bar on each row's meta line (the winner's in ink, the rest muted, no bar at 0), then "How everyone ranked". If someone didn't vote, it says no points came from them. A tie shows a banner: "Wingspan and Heat tied on 9 points; the draw chose Heat". Coral stays on the band only.
- After the Wheel: "The Wheel landed on Heat, 1 of 4 Games, each equally likely."
- Actions: Open the Game, "Done with this Pick" (closes the Pick; the Game stays Now Playing), and "Run another".
- **Hand-off to Now Playing:** the winner becomes Now Playing as soon as the card is dealt. The bottom bar's Now Playing tab (or the rail item) switches to it.

**Tonight's Pick card** follows the stage: "Dana is setting the table", "Nominating · 4 of 6", "The Wheel is spinning", "Vote open · 3 of 5 voted", "Picked". Its action changes to match: Open the Pick, Nominate, Watch, Vote, See the result.

**Wide screens:** the stack sits in the main column (max 680 px). A right pane holds what the stage needs:
- the Games that fit while setting the table and nominating;
- who's here, with each Member's part (nominated, voted, didn't vote) during the Wheel, the Vote and Picked.

**Loading:** a skeleton card.

## Content

Members, the Library, nominations and votes are made up. Box values are approximate.

## Captures

The captures aren't committed. The resolution comment on the issue links the Figma review board.
