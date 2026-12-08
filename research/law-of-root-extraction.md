# Do numbered clauses in the Law of Root extract cleanly as Rules?

Research for [issue #15](https://github.com/shahafashash/boardgames-app/issues/15) (map: #1). It tests the one case that [#10](https://github.com/shahafashash/boardgames-app/issues/10) left open: "where a Rulebook numbers its clauses, the number becomes the Rule's label". It follows [What survives extracting the Slay the Spire, Root and Wingspan rulebooks?](https://github.com/shahafashash/boardgames-app/issues/14) ([findings](https://github.com/shahafashash/boardgames-app/blob/research/real-rulebook-extraction/research/real-rulebook-extraction.md)). Date: 2026-12-08.

The *Law of Root* (October 13, 2025 edition) and the *Learning to Play* booklet are the Host's own copies. They and their extracted text stay on the Host's machine and are not in this repo. This file quotes only clause numbers, heading names and a few words at a time.

## Short answer

- **Yes. Clause numbers come through completely and attached to the right text.** All 808 numbered items in the Law's text layer come out of Docling's JSON, in order, on the right page, each starting with its own text. Docling's text for each numbered item matches the PDF's text layer letter for letter in 775 of 808 cases (98% or more similar), and the rest differ only by trivial things such as a heading word or an icon glyph.
- **One trap:** for 318 of the 490 clauses, Docling moves the number out of the item's `text` into a separate `marker` field. The importer must read `marker` + `text`. Reading `text` alone finds only 45% of the numbers.
- **The numbers give an exact hierarchy.** Every one of the 808 numbers has its parent number in the book (for example 9.2.9.II.b → 9.2.9.II → 9.2.9 → 9.2 → 9). Docling's own heading levels are useless here (all 204 headings come out at level 1, and "Birdsong" or "Daylight" each appear 13 times), but the numbers make them unnecessary. **No outline review is needed for the numbered part.** Only the unnumbered front and back matter (pp. 2 and 30–32) needs a decision, and that is the same every time.
- **Rules:** one Rule per three-part clause ("9.2.9"), with its lettered sub-clauses (I, II, a, b) folded in, plus one Rule for each heading whose own intro text is 20 tokens or more. That gives **541 Rules: median 35 tokens, 90th percentile 94, maximum 612** ("9.2.9 Relationships"). That is about 9 times as many Rules as *Learning to Play* (~60), each about a quarter of the size.
- **Cross-references resolve.** *Learning to Play* has exactly **one** clause reference, "(9.2.9)" on p.19, and it resolves (1 of 1). The Law's own references are a bigger test: **173 of 173 resolve** (87 in the body, 82 in the index, 4 on the Key Rules page), including sub-clause references such as "4.3.5.II" and ranges such as "3.3.1.I–II".
- **#10's clean-up rules mostly hold, with small changes**: the number replaces the heading path; references to a sub-clause point at its clause; the index, credits and Key Rules summary page are not Rules; the two reference tables stay inside the clause they belong to. The hidden-text filter and the "… Example" rule are not triggered by this book. Details below.

## Setup

- Machine: this Mac (Apple M3, 16 GB RAM). Same virtualenv as #14: Python 3.12, `docling` 2.157.0, `pymupdf` 2.2, RapidOCR. Docling ran with defaults (`DocumentConverter()`), using `run_docling.py` from #14 unchanged.
- **Ground truth** came from the PDF's own text layer, independently of Docling. The Law has a clean, consistent layout (measured with PyMuPDF):
  - section titles are 18–21 pt ("9. Vagabond", "A. Advanced Setup"),
  - sub-section headings are 12 pt ("9.2 Faction Rules and Abilities"),
  - every clause line starts with a 6 pt number span ("9.2.9", "G.4"), or a relative one ("II", "b") that hangs off the clause above it.

  `truth.py` reads that layout column by column and lists 808 numbered items: 26 sections, 157 headings, 490 clauses, 105 sub-clauses (I, II, …) and 30 sub-sub-clauses (a, b, …). They are all distinct and none is missing its parent. The appendices use letters (A, C, G, H, K, L, M, V), and the glossary is numbered G.1–G.36.
- Scripts are in `research/law-of-root-extraction-scripts/`. They take file paths as arguments and print only statistics and clause numbers. Their output went to a scratch directory outside the repo.
  - `truth.py` builds the ground-truth list.
  - `clauses.py` compares Docling's JSON with it and builds and measures candidate Rules.
  - `refs.py` checks that cross-references resolve.
  - `booklet_refs.py` lists the Law references printed in *Learning to Play*.
- Tokens are counted with tiktoken `cl100k_base`, as in #14.

## The PDF at a glance

| | *Law of Root*, Oct 13 2025 |
|---|---|
| Pages | 32: contents (p.1), "Reading the Law" and three Q&As (p.2), rules (pp.2–22), appendices (pp.22–29), credits and index (pp.30–31), Key Rules summary (p.32) |
| PDF bookmarks | none |
| Text layer | yes. 0 U+FFFD characters (unlike *Learning to Play*'s broken "Th" ligature). **No text clipped out of view** on any page (unlike *Learning to Play*'s 9 pages). |
| Icons | Item icons are glyphs of an icon font (156 spans) and come out as single capital letters, for example "Exhaust one F". Faction icons come from a second icon font (39 spans). |
| Tables | 2, both under "5.2 Reach" (p.5), repeated on the Key Rules page (p.32) |
| Docling run | **126 s** for the conversion (129 s wall), **2.75 GB** peak memory. Models were already cached from #14. |

## Do clause numbers come through reliably, attached to the right text?

**Yes, as long as the importer reads Docling's `marker` field.**

| Kind | Found by Docling | Wrong page | Wrong opening words | Docling label |
|---|---|---|---|---|
| Section ("9. Vagabond") | 26 / 26 | 0 | 9 (a doubled faction-icon letter after the title, e.g. "Vagabond VV") | `section_header` |
| Heading ("9.2 Faction Rules and Abilities") | 157 / 157 | 0 | 0 | `section_header` (156), `list_item` (1) |
| Clause ("9.2.9 Relationships.") | 490 / 490 | 0 | 1 (an icon dropped, "H.2.2 Ability ( )") | `list_item` |
| Sub-clause ("II Defenseless.") | 105 / 105 | 0 | 0 | `list_item` |
| Sub-sub-clause ("b The Vagabond.") | 30 / 30 | 0 | 0 | `list_item` |

- **Order:** taken in Docling's body order, the 808 numbers never go backwards (0 of 807 steps). The two-column layout does not confuse it. That matters, because a sub-clause like "II" only gets its full number (4.3.5.II) from the clause before it.
- **No merged clauses:** no clause number turns up in the middle of another item, so no item holds two clauses.
- **Where the number sits:** sections, headings and the relative sub-clause markers keep their number at the start of `text`. For clauses it varies: 318 have the number in `marker` with `text` starting at the clause title, and 172 keep it in `text` with an empty `marker`. Reading `text` alone found only 364 of the 808 numbers (45%).
- **Right text, measured:** each numbered item's Docling text (up to the next number) was compared with the text layer's text for the same item.
  - On a letters-only comparison, 775 items are at least 98% similar, 32 are 90–98% and 1 is exactly 90%.
  - The lowest cases differ by the relative marker itself ("III") or by a heading ("APPENDICES") that falls between two clauses.
  - On a word-for-word comparison, the median is 100% in both directions. The misses are line-end hyphenation in the text layer ("respec-tive"), the doubled faction-icon letters, and in-text references.
- **Tables:** both "Reach" tables come out complete (13 and 27 cells, none empty) inside clause 5.2.
- **Markdown export:** it keeps all 673 absolute numbers but gives sub-clauses invented list numbers ("2. I Mouse, Rabbit, or Fox Dominance"). #10 already chose the JSON, which is right here too.
- **What is lost:** icons become bare capital letters, such as "F" for an item, which mean nothing without a lookup. One icon inside "( )" is dropped altogether. The page image (#10) still covers these.

## Does the numbering give an exact heading hierarchy?

**Yes, for everything that is numbered.**

- Every one of the 808 numbers has its parent in the book. The heading path comes straight from the number plus each ancestor's title, for example "9 Vagabond › 9.2 Faction Rules and Abilities › 9.2.9 Relationships".
- Docling's own levels carry no information: all 204 `section_header` items are level 1. Sub-section titles repeat heavily ("Birdsong", "Daylight", "Evening", "Overview" and "Faction Rules and Abilities" 13 times each, "… Setup" 14). Only the number tells "7.5 Daylight" from "9.5 Daylight".
- Docling nests the I/II/a items in list groups, not under their clause item, so the parent must come from the number and reading order, not from Docling's tree. This works because the order is perfect (see above).
- One clean-up: 9 faction section titles end with a doubled faction-icon letter ("7. Eyrie Dynasties EE"), which should be stripped from the label.
- **Not numbered** (20 Docling headings):
  - **Front matter, p.2:** "Reading the Law" plus three question-and-answer rules of thumb. Docling marks Q1 and Q3 as headings but Q2 as plain text.
  - **Back matter, pp.30–32:** Credits, Index, Key Rules. The Key Rules page has its own unnumbered headings such as "Move (4.2)", which point back into the numbered clauses.
  - **The "APPENDICES" banner, p.22.**

## How many Rules, and how large?

| Unit | Rules | Median | 90th pct | Max | Notes |
|---|---|---|---|---|---|
| Every number is its own Rule (sections, headings, clauses, I/II, a/b) | 808 | 27 | 66 | 214 | Many tiny Rules. A heading with no intro text becomes an empty Rule. |
| **One Rule per clause, sub-clauses folded in** | 490 | 33 | 89 | 612 | 41 clauses have sub-clauses |
| … plus headings and sections whose own intro text is at least 20 tokens | **541** | **35** | **94** | **612** | The other 132 headings have under 20 tokens of their own text and only serve as labels |

- **Largest Rules:** "9.2.9" (612 tokens, with 13 sub-items: I–III and their a–d), "18.5.1" (496), "15.5.2" (395) and "17.6.1" (323). 2 Rules exceed 400 tokens. 14 clauses span two pages.
- **Unnumbered front and back matter** (tokens):
  - p.2: "Reading the Law" 103, Q1 122, Q3 133.
  - pp.30–32: the index about 830 in all, the credits about 990 (553 of them the playtester list), and the Key Rules page about 710 including the repeated tables.
- **Compared with #14:** *Learning to Play* gave about 60 Rules with a median of 156 tokens. The Law gives about 9 times as many Rules, about a quarter of the size. Sizes are smaller and more even than in any of the three books in #14, where the 90th percentile was 342–688.

Why fold sub-clauses into their clause:
- References mostly point at the clause or heading level. Of the Law's 173 references, 106 point at clauses, 45 at headings, 21 at sub-clauses and 1 at a sub-sub-clause.
- A sub-clause alone is often a fragment. The median whole clause is only 33 tokens.
- A reference to "4.3.5.II" can open Rule 4.3.5 and point to the "II" in it.

## Can *Learning to Play*'s references be resolved?

**Yes: 1 of 1. But there is only one.**

- Both the PDF text layer (PyMuPDF) and the Docling JSON from #14 show that *Learning to Play* contains exactly one clause reference: "see Law of Root (9.2.9)" on p.19, in the Vagabond's "Relationships" section. Its only other mention of the Law is "Read The Law of Root!" on p.24, with no number. The text clipped out of view on its other pages has no references either.
- "9.2.9" resolves to the Law's clause "9.2.9 Relationships", p.9, the Vagabond's relationships rule, which matches the context.
- The Law's own references show the mechanism works at scale. All of them use the same number format, and Docling reproduces them exactly as the text layer has them:

| Where | References | Distinct | Resolve to an extracted number |
|---|---|---|---|
| Law body, pp.2–29 ("(9.4.2)", "See 1.1.2.") | 87 | 72 | 87 (100%) |
| Law index, pp.30–31 ("hand limit and, 3.3.2"; "winning with, 3.3.1.I–II") | 82 | 67 | 82 (100%), including 3 ranges |
| Law Key Rules, p.32 ("Move (4.2)") | 4 | 4 | 4 (100%) |
| *Learning to Play* | 1 | 1 | 1 (100%) |

- **What could fail, and did not here:**
  - A reference to a sub-clause needs the full number, which only exists after the I/II/a items are given their clause prefix in reading order.
  - A range ("3.3.1.I–II") needs both of its ends checked.
  - The numbers inside the index are references, not clause starts, so the index must not be cut into Rules by number.

## Do #10's clean-up rules still hold?

| #10 rule | On the *Law of Root* | Change needed |
|---|---|---|
| Unit is the smallest section under one heading, from Docling's JSON | Holds if "heading" includes the numbered clause items, which Docling labels `list_item`, not `section_header`. | Cut at every number, not only at `section_header`. Fold I/II/a into their clause. Read `marker` + `text`. |
| Fold a heading with about 20 tokens or less of body into the next section's label | Holds. 132 of 183 headings and sections have under 20 tokens of their own text. 51 have an intro ("Your Birdsong has three steps…") and become Rules. | None, except that the label is now the number path. |
| "… Example" sections and designer's notes attach to the Rule before them | Not triggered: the Law has no example headings. Its clarifications are italic parentheticals inside the clause and stay in it. | None. |
| One Rule per glossary entry; one Rule per reference table | Glossary: the entries are already numbered clauses G.1–G.36, so this follows from the numbers. Tables: the two "Reach" tables are part of clause 5.2's text. | Keep a table inside its numbered clause rather than making it a separate Rule. |
| One Rule per FAQ question-and-answer pair | p.2's Q1–Q3 are rules of thumb in Q&A form, but Docling labels them inconsistently: Q1 and Q3 as headings, Q2 as text. | Split on "Q<n>." / "A<n>." text, not on Docling labels. |
| Label each Rule with a heading path | Replaced by the number path, which is exact. | The number is the label. The title path comes from the ancestors' titles. Strip trailing faction-icon letters. |
| Filter hidden or clipped text | Not triggered: the Law has none. | None. Keep the filter for other books. |
| Outline review after import, by default | Not needed for the numbered part: hierarchy, order and pages all came out exact. | Skip the review when the numbers form a complete tree, or show only the unnumbered pages. |
| Import takes about 40–100 s and 3 GB | 126 s and 2.75 GB for this 32-page book | Say "about 1–2 minutes per rulebook". |

**New, for numbered Rulebooks:**
- The index, the credits and the Key Rules summary page are not Rules. The index and the Key Rules page are lists of references, and Key Rules repeats rules and tables already in clauses.
- Their references can still be resolved and shown as links. The index also offers extra search terms for each clause, for example "hand limit and, 3.3.2".

## Recommendation for #10

Amend #10's "numbered clauses" line from "untested" to measured:
- **Rule:** in a Rulebook whose clauses are numbered, a Rule is one three-part clause ("9.2.9") with its I/II/a sub-clauses inside it. A heading with its own intro text of 20 tokens or more is also a Rule. The label is the number plus the title path, for example "9.2.9 Relationships (Vagabond › Faction Rules and Abilities), p.9".
- **Cross-references:** a reference in any Rulebook of the same Game, such as "(9.2.9)" in *Learning to Play*, links to that Rule. A reference to a sub-clause links to its clause.
- **Outline review:** skipped automatically for the numbered part. Unnumbered front and back matter is handled by fixed rules: drop credits, the index and summary pages, and split Q&As.
- **Pipeline:** read Docling's `marker` field, and cut at numbers rather than only at `section_header`.
- **Import time:** up to about 2 minutes per rulebook.

## Open points

- Only one numbered Rulebook was tested. Another publisher's numbering (for example "Rule 4b" or numbers without a fixed font size) would need its own check. The cut-at-numbers method does not depend on font sizes, but the ground truth here did.
- The single *Learning to Play* reference is too few to say whether teaching booklets generally cite their reference book. Matching *Learning to Play* sections to Law clauses by topic (for example "Eyrie Dynasties › Daylight" ↔ "7.5 Daylight") was not tested.
- Icon letters such as "F" are kept as letters. Whether the app should map them to words, which would need a per-Game lookup, is not decided.
