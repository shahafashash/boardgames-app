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
A **Game** that extends a base **Game**, with its own **Owner** and **Rulebook**; it can change what the base supports (player count, co-op or competitive).
_Avoid_: Add-on, DLC, module

**Rule**:
The smallest citable unit of a **Rulebook**: the text under one heading (or one glossary entry, reference table, FAQ answer or errata note), named by its heading path and page(s).
_Avoid_: Section, clause, chunk

**Question**:
Something a player asks about a **Game**; its answer cites the **Rules** it rests on.
_Avoid_: Query, prompt

**Tutorial**:
A guided path for learning a **Game**.
_Avoid_: Walkthrough, guide

**Sketch**:
A diagram that illustrates one or more **Rules**.
_Avoid_: Illustration, drawing

### The group

**Member**:
One of the friends in the group, identified by name alone.
_Avoid_: User, account, player profile

**Game Night**:
One evening of play; a **Member** who has picked their name stays known for the rest of it.
_Avoid_: Session, event, meetup

**Host**:
The **Member** whose home every **Game Night** happens at, and who starts the app for it.
_Avoid_: Admin, server owner

**Library**:
The **Games** the group owns, and only those; a **Game** can be in the Library with or without a **Rulebook**.
_Avoid_: Collection, shelf, catalogue

**Owner**:
A **Member** with a copy of a **Game** in the **Library** on their shelf; a **Game** can have several.
_Avoid_: Holder

**Vote**:
The **Members**' ranking of candidate **Games** to decide what to play on a **Game Night**.
_Avoid_: Poll, pick
