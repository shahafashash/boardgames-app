# Game Night Companion

A private companion app for one group of friends' weekly board game nights: learning games, settling rules at the table, and keeping track of what they own.

## Language

### Games and rules

**Game**:
A board game the app covers, added deliberately by the group.
_Avoid_: Title, boardgame entry

**Rulebook**:
The source text of a **Game**'s rules, supplied by the group as one or more documents (rules, FAQ, errata, reference sheet); errata overrides the text it corrects.
_Avoid_: Manual, rules PDF

**Expansion**:
A **Game** that extends a base **Game** in the **Library**; documents of the base **Game**'s **Rulebook** can be marked as its own, and a **Question** draws on them only while it is in play. It can change what the base supports, such as its player count, or add **Modes**.
_Avoid_: Add-on, DLC, module

**Mode**:
A way a **Game** can be played: competitive, co-op or solo; a **Game** can have several.
_Avoid_: Play style, game type

**Rule**:
The smallest citable unit of a **Rulebook**: the text under one heading, or one numbered clause where the **Rulebook** numbers them (or one glossary entry, reference table, FAQ answer or errata note), named by its heading path or clause number and page(s).
_Avoid_: Section, chunk

**Question**:
Something a **Member** asks about a **Game** and the **Expansions** in play; its answer cites the **Rules** it rests on, or says the **Rulebook** doesn't cover it.
_Avoid_: Query, prompt

**Verdict**:
The answer to a **Question** in a few words, shown before the explanation, and only when the **Rulebook** settles it (never for a gap in the rules, a **Question** outside them, or a question back).
_Avoid_: Ruling, summary, TL;DR

**Caption**:
The line an answer leads with when the **Member** asked to be shown something (a **Sketch** or what a term means) and nothing is being ruled on; it names what is shown, in place of a **Verdict**.
_Avoid_: Title, heading

**Chat**:
A conversation with the app about one **Game** (and the **Expansions** in play), holding any number of **Questions** on any topics, kept for every **Member** to read or continue on a later **Game Night**.
_Avoid_: Thread, conversation, session

**Tutorial**:
A guided path for learning a **Game** by playing its first round together, written by the app from the **Rulebook**: setup and each turn as steps the table does, each citing its **Rules**, with the rest of the **Game** taught when it comes up.
_Avoid_: Walkthrough, guide

**Sketch**:
A picture drawn into an answer in a **Chat** when the conversation calls for one (a flowchart, a scene of the table, the parts of a component, or a comparison), illustrating the **Rules** that answer cites.
_Avoid_: Illustration, diagram, chart

### The group

**Member**:
One of the friends in the group, registered with a name and a PIN and signed in on their own phone.
_Avoid_: User, account, player profile

**Game Night**:
One evening of play at the **Host**'s home.
_Avoid_: Session, event, meetup

**Host**:
The **Member** whose home every **Game Night** happens at, who starts the app for it and can reset a **Member**'s forgotten PIN.
_Avoid_: Admin, server owner

**Library**:
The **Games** the group has, held in common, and only those; a **Game** can be in the Library with or without a **Rulebook**.
_Avoid_: Collection, shelf, catalogue

**Now Playing**:
The **Game**, with the **Expansions** in play, that the group is playing right now on a **Game Night**; the same for every **Member**.
_Avoid_: Current game, active game

**Pick**:
The group deciding which **Game** to play next on a **Game Night**: **Members** say how many are playing and shortlist candidates, then a **Wheel** or a **Vote** chooses one.
_Avoid_: Selection, choice, poll

**Vote**:
The way to run a **Pick** by voting, ranked (each **Member** ranks their top three) or unranked (one vote each); each voter locks their choice, and the results are revealed to everyone when the **Member** who started the **Pick** says so.
_Avoid_: Poll, ballot

**Wheel**:
The random way to run a **Pick**: one spin, every candidate equally likely.
_Avoid_: Spinner, roulette, draw
