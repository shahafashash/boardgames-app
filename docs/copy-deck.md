# Copy deck: Game Night Companion

The words for every screen of the redesign. `DESIGN.md` holds the look; this file holds what the app says. Terms are the glossary's (`GLOSSARY.md`), capitalised as there. Decided in [What do the app's labels, empty states and errors say?](https://github.com/shahafashash/boardgames-app/issues/59), part of [Map: UI redesign as a proper web app](https://github.com/shahafashash/boardgames-app/issues/37).

Where a prototype and this deck disagree, this deck wins.

## Voice

The app talks like the friend holding the rulebook: short, plain and sure of itself, and never cute. It is read at the table, mid-game, at a glance.

1. **Sentence case** everywhere. The only capitals are a sentence's first word, names and glossary terms (Game, Rulebook, Rule, Question, Thread, Sketch, Member, Library, Pick, Vote, Wheel, Expansion, Mode, Verdict, Host, Now Playing). Band words are uppercase only through the Band style; they are written in sentence case.
2. **Talk to "you".** On your own phone your name is always "you" ("waiting for you and Tamar"). Other Members are named.
3. **Buttons are a verb plus the thing**, and name it when they can: "Add Carcassonne", "We're playing Wingspan", "Start the Vote", "Remove Root". Never "OK", "Submit", "Yes", "Confirm" or "Continue".
4. **Busy buttons** become the -ing form of their verb: Asking, Adding, Spinning, Removing, Joining, Saving, Attaching.
5. **Changes everyone sees say so** with "for everyone": "Edit changes it for everyone", "Now Playing for everyone".
6. **Empty states** have three parts: a heading saying what isn't there yet, one line saying what happens next, and one action.
7. **Errors** say what happened in the table's terms, then the fix, then offer one recovery action. They never blame the Member, and never show a status code, a stack trace or a service name. Technical detail goes in a folded "Details for the Host".
8. **Confirmations** ask the question with the thing named ("Remove Root from the Library?"), list what goes with it, and repeat the verb on the action ("Remove Root"). Cancel sits on the left.
9. **Numbers** are digits. Ranges use an en dash with no spaces ("2–4 players", "60–90 min"). "min" is for minutes, "p." / "pp." for pages. Waits are "about 30 seconds"; times are relative ("2 min ago", "just now").
10. **Typography:** curly quotes and apostrophes (’ “ ”). The ellipsis (…) only ends a menu item that opens a confirmation ("Remove me…") or a placeholder. A middot (·) separates facts on one line.
11. **Glossary words only.** Never "user", "session", "collection", "spinner", "poll", "current game" or "on the table" (for Now Playing). The rewrites below fix the prototypes where they slipped.

## The Verdicts and band words

| Where | Text |
|---|---|
| Verdict set by the app when the Rulebook doesn't cover the Question | Not covered |
| Verdict set by the app when the answer is a Question back | Depends |
| No Verdict (missing or too long) | the band word alone: "Answer" |
| Answer card, streaming | Answer · Reading (with the timer) |
| Answer card, queued | Answer · Waiting, 1 ahead |
| Answer card, failed | Answer · Didn’t finish |
| Band words | Answer · Rule · Sketch · Picked · Tonight · Now Playing · Pick · Nominate · Vote · Wheel · About · New |

## Shell

| Element | Text |
|---|---|
| Bottom bar / rail | Tonight · Library · Pick · (Now Playing tab: the Game's name) |
| Rail divider | Now playing |
| Name chip menu header | (your name) · Here tonight · on this phone |
| Menu: Rename | Rename · Change how your name reads |
| Menu: Not me | Not me · Pick another name on this phone |
| Menu: Remove me | Remove me… · Leave the Members for good |
| Rename dialog | Title "Rename yourself" · field "Your name" · Cancel · Save |
| Remove me dialog | Title "Remove yourself from the Members?" · "Your Questions stay in their Threads under your name." · Cancel · Remove me |
| Reconnecting banner | **Reconnecting.** Changes from others show up again once it’s back. |

## Who are you?

| Element | Text |
|---|---|
| Heading | Who are you? |
| Lead | Tap your name. This phone remembers you for the rest of the night. |
| Name tab status | Here tonight · Not here yet |
| New tab | I’m new · Add your name |
| Join card | Band "New · Join the group" · field "Your name" · hint "It’s how the group sees your Questions and your Votes. You can rename yourself later." · Join |
| Footnote | Anyone can pick any name. It’s a group of friends, not a login. |
| Name taken | “Dana” is already a Member. Tap that name instead. |

## Tonight

| Element | Text |
|---|---|
| Now Playing card | Band "Now Playing" · "with Riverfolk · 2–4 players" · "Expansions in play" toggles · Open Root · Done playing |
| Expansion not ready | Only Expansions with a ready Rulebook can be in play. |
| Fit row | **20 Games fit** the 5 of you |
| Pick card band, by stage | Dana is setting the table · Nominating · 4 of 6 · The Wheel is spinning · Vote open · 3 of 5 voted · Picked |
| Pick card action, by stage | Open the Pick · Nominate · Watch · Vote · See the result |
| Here tonight | Here tonight (name pills) · "Not here yet: Tamar, Noa" |
| Empty | **Nothing playing yet** · Start a Pick to choose together, or open a Game in the Library and tap “We’re playing this”. · Start a Pick · Open the Library |

The prototype's "Nothing on the table yet" is replaced: the glossary avoids "on the table" for Now Playing.

## Library

| Element | Text |
|---|---|
| Title | Library (count beside it) |
| Find field | placeholder "Find a Game" |
| Add | Add a Game |
| Filter chips | Fits 5 · Under an hour · Rulebook ready |
| Row meta | 2–4 players · 60–90 min · 3 Expansions |
| Rulebook status | Ready · Needs review · No Rulebook · Importing |
| Hidden by filters | **Root is hidden by your filters.** It runs 240–480 min. · Clear filters |
| No match | **No Game called “Carcassonne”.** Not in the Library yet? Add it, and the group can use it from tonight. · Add “Carcassonne” |
| No Games | **No Games yet** · The Library holds the Games the group owns. Add the first one; its Rulebook can come later. · Add a Game |
| Host footer | For the Host: download answers flagged as wrong as draft rows for the Question test set. |
| Wide, nothing open | **Open a Game** · Its details, Expansions and Rulebook show here, with “We’re playing this”. |

## Setting Now Playing

| Element | Text |
|---|---|
| Game header link | We’re playing this · (while playing) Now playing with Riverfolk |
| Dialog title | Play Wingspan now? |
| Body | It becomes Now Playing for everyone, and answers use the Expansions in play. |
| Replacing | This replaces Root with Riverfolk. |
| Actions | Cancel · We’re playing Wingspan |
| Done playing | Done playing (no confirmation; Now Playing clears for everyone) |

## A Game: header and section tabs

Tabs: **Ask · Rules · About**. Back on the phone: "Library" (or where you came from).

## Ask

| Element | Text |
|---|---|
| Dock placeholder | Ask about Root |
| Dock hint | Answers take about 30 seconds |
| Expansions in play | Asking with · (toggles) |
| Ledger heading | Asked before (count) |
| Ledger row meta | Dana · 2 min ago · 3 follow-ups · with Riverfolk · p. 12 |
| Row marks | May be out of date · Flagged as wrong |
| Filtering, matches | Not the same Question? Send it and the answer lands here for everyone, in about 30 seconds. · Ask it |
| Filtering, none | **Nobody has asked this yet** · Send it and the answer lands here for everyone, in about 30 seconds. · Ask it |
| No Questions yet | **Nothing asked yet** · Ask anything about Root’s rules. The answer quotes the Rulebook. |
| No Rulebook | **Root has no Rulebook yet** · Attach it in Rules, and Ask turns on once its outline is checked. · Go to Rules |
| Rulebook in review | **Root’s Rulebook is in review** · Ask turns on once its outline is accepted. · Review the outline |

## Thread

| Element | Text |
|---|---|
| Question line | Dana asked · with Riverfolk |
| Waiting | The model is answering Omer’s Question about Wingspan first. Yours starts right after. |
| Streaming steps | Searching the Rules · Reading 2.5, 3.1 · Writing |
| Streaming note | You can keep playing; it lands here for everyone. |
| Quotes heading | From the Rulebook |
| Not covered | Closest Rules · Not from the Rulebook |
| Question back | Question back: (the question) · Follow up in the dock |
| Follow-up dock placeholder | Ask a follow-up |
| Out of date banner | **May be out of date.** A Rule this answer cites has changed. · Re-ask |
| Re-asked | Asked again below. |
| Flag | Flag as wrong · dialog "What’s wrong with it? (optional)" · Cancel · Flag as wrong |
| Flagged banner | **Flagged as wrong** by Dana. · Unflag |
| Didn’t finish | The model stopped after 2 minutes without an answer. Your Question is kept; asking again usually works. · Ask again |
| Sketch | Draw a Sketch · Drawing a Sketch… · Sketch · (title) · Expand |
| Sketch failed | **The Sketch didn’t come out.** Drawing it again usually works. · Draw again |

## Rules

| Element | Text |
|---|---|
| Search placeholder | Search Root’s Rules |
| Documents | Law of Root · 32 p. (as tags) |
| No hit | **No Rule mentions that** · Try another word, or ask it in Ask: the answer says when the Rulebook doesn’t cover something. |
| Rule card | Rule · 2.5 Ruling a Clearing · Cited by · Refers to · Corrects 4.2 (errata) |
| Page sheet | Page 12 · previous / next / full screen · Back to p. 12 |
| Wide, nothing open | **Rules open here** · Search, or pick a Rule from the outline. |

## Page viewer

| Element | Text |
|---|---|
| Top strip | Law of Root · p. 12 of 32 · Close |
| Counter on a cited page | p. 12 of 32 · Cited |
| Controls (labels) | Previous page · Next page · Zoom in · Zoom out · Fit |
| Failed | **This page didn’t load.** · Try again |

## Rulebook import and review

| Element | Text |
|---|---|
| No Rulebook | **Attach Root’s Rulebook** · Add it as one or more PDFs: the rules, and any FAQ, errata or reference sheet. Reading takes a minute or two per PDF. · Attach PDFs |
| Drop zone | Drop PDFs here, or choose them |
| Importing | Reading 2 PDFs. This takes a minute or two per PDF; the outline opens for review when it’s done. · Reading page 19 of 32 · Next, 4 pages |
| Import failed | **The import didn’t finish.** Attach the PDFs again to retry. · Attach PDFs |
| Review intro | **Check the outline.** Fix heading paths, merge, split or delete Rules, then accept it to turn on Ask and search. |
| Review actions | Fix path · Merge into previous · Split · Delete · Rename a heading · Accept outline |
| Split | Split before which paragraph? |
| Wide, nothing picked | **Pick a Rule to check it** · Its page opens here beside the outline, with Fix path, Merge, Split and Delete. |
| Accepted | 2 PDFs · 214 Rules · accepted |
| Add documents | Add documents (errata, FAQ) |

## About and forms

| Element | Text |
|---|---|
| Facts footer | Tap a fact to set or change it, for everyone |
| Unset fact | Set play time · Set complexity · Set best with · Set Modes |
| Fact row editing | Done |
| Expansions | Expansions · Add · Ready · Needs review · No Rulebook · "No Expansions yet." |
| Add a Game dialog | Title "Add a Game" · "Only the name and players are needed. The rest can wait, and the Rulebook comes after." · Name · Players "2 to 5" · Cancel · Add Carcassonne |
| Already in the Library | Already in the Library · (Game row) Open |
| After adding | **Carcassonne is in the Library.** Attach its Rulebook to search it and ask about it tonight. · Attach the Rulebook |
| Add an Expansion sheet | Title "Add an Expansion to Root" · "Fill in only what it changes, as Root plays with it. Leave the rest: it stays as Root has it." · No change · Root plays 2–4 · Changed from 2–4 · Modes it adds · Cancel · Add to Root |
| Complexity weights | 1 Light · 2 · 3 · 4 · 5 Heavy |
| Remove a Game | Title "Remove Root from the Library?" · "These go with it:" (Expansions, Rulebooks, Threads with counts) · Cancel · Remove Root |
| Remove an Expansion | Title "Remove Riverfolk from Root?" · same pattern · Remove Riverfolk |

## Pick

| Element | Text |
|---|---|
| No Pick open | **No Pick open** · Set the table, nominate Games, then spin the Wheel or Vote. The winner replaces what’s Now Playing. · Start a Pick |
| Page title | Dana’s Pick |
| Set the table | Players (Everyone here tonight) · Time we have: Any · 30 min · 1 hour · 90 min · 2 hours · Complexity: Any · Light · Medium · Heavy · Mode: Competitive · Co-op · Solo · "17 Games fit" · Open nominations |
| Others while set | Dana is setting the table. You can nominate as soon as they’re set. |
| Nominate band | Nominate · 4 of 6 nominated |
| Nominate rows | Root with Riverfolk · 2–6 players · 60–90 min · Dana · Withdraw |
| Nothing nominated | **Nothing nominated yet** · If nobody nominates, the app suggests up to 6. |
| Full | 6 nominated: withdraw one to swap |
| Games that fit | Games that fit · Nominate · ✓ Nominated |
| Starter actions | Spin the Wheel · Start a Vote → timer None · 2 min · 5 min · 10 min → Start the Vote |
| Others | Dana starts the Wheel or a Vote when the group is ready. |
| Nothing fits | **No Game fits** 5 players · up to 30 min · heavy · Drop the time limit · 6 fit (others: "Dana can loosen it.") |
| Wheel | Wheel · Spinning · Landed on Heat: Pedal to the Metal |
| Vote | Vote · Rank your top 3 · "Tap your favourite first, then your next two. 1st gets 3 points, 2nd 2, 3rd 1." · Rank 2 more · Send my ranking · Your ranking is in · Change my vote · Close the Vote now |
| Vote progress | 3 of 5 voted · waiting for you and Tamar |
| Counting | Counting the points |
| Picked | Picked · Heat: Pedal to the Metal · Now Playing for everyone · replaces Root · Open Heat · Done with this Pick · Run another |
| After a Wheel | The Wheel landed on Heat, 1 of 4 Games, each equally likely. |
| After a Vote | How everyone ranked · "Tamar didn’t vote, so no points came from them." |
| Tie | Wingspan and Heat tied on 9 points; the draw chose Heat. |
| Tucked summaries | Table set · 5 players · up to 90 min · Nominated · 4 Games · Vote · 4 of 5 voted · closed by Dana · Back to the Vote |

The prototype's "4 of 6 on the table" becomes "4 of 6 nominated", for the same glossary reason as on Tonight.

## Errors

The server's messages are written for Members and mostly stay. This table sets how each kind shows, and rewrites the ones a Member shouldn't read as they are.

| Kind | Shows as | Text | Action |
|---|---|---|---|
| Can’t reach the server (network) | danger banner over the screen | **Can’t reach the Host’s laptop.** Check you’re on the house Wi-Fi, then try again. | Try again |
| Answering service down (503: model, embeddings) | error card in the answer’s place | **The Host’s laptop can’t answer right now.** Ask the Host to check the answering service, then try again. Your Question is kept. | Ask again · Details for the Host |
| Search service down (503: reranker, embeddings) | error card in the results' place | **Rule search isn’t working right now.** The outline still works. Ask the Host to check the search service. | Try again · Details for the Host |
| Answer cut off or unreadable (502) | Answer · Didn’t finish | The model stopped before the answer was finished. Your Question is kept; asking again usually works. | Ask again |
| Sketch failed (502) | Sketch error card | The Sketch didn’t come out. Drawing it again usually works. | Draw again |
| Thing gone (404 Game, Expansion, Thread, Rule) | empty card in its place | **Root isn’t in the Library any more.** Someone may have removed it. | Back to the Library |
| Page gone (404 page) | page error card | This page didn’t load. | Try again |
| Not signed in (401) | no message | goes to Who are you? and back afterwards | |
| Only the starter (403) | none: the control isn’t shown | | |
| State moved on (409) | banner with the new state, the screen refreshed | e.g. **The Vote has closed.** See the result. / **Someone started the Pick already.** / **The Sketch is already being drawn.** | the matching next step |
| Field problems (400) | under the field, danger text | names the fix (below) | |
| Anything else | danger banner | **Something went wrong.** Try again; if it keeps happening, tell the Host. | Try again · Details for the Host |

Field messages (rewrites of the server's text):

| Server says | Show |
|---|---|
| A Game needs its player count (min–max) | Set how many can play, like 2 to 4. |
| The maximum player count is below the minimum | The most players is below the fewest. |
| A name is required / … needs a name | Give it a name. |
| Names are at most 40 / 100 characters | Keep the name under 40 characters. |
| Type your Question | Type your Question first. |
| Keep the Question under N characters | Keep it under N characters, or split it into two Questions. |
| X is not a PDF | Root_FAQ.docx isn’t a PDF. Export it as a PDF and attach that. |
| X is already in the Library | Carcassonne is already in the Library. (with Open) |
| X is already a Member | “Dana” is already a Member. Tap that name instead. |
| Rank N different candidates | Rank 3 different Games, favourite first. |
| There are already 6 nominations | 6 nominated: withdraw one to swap. |
