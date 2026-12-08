# What survives extracting the Slay the Spire, Root and Wingspan rulebooks?

Research for issue #14 (map: #1). It follows on from [How well can Rulebook PDFs be turned into Rules?](https://github.com/shahafashash/boardgames-app/issues/3) ([findings](https://github.com/shahafashash/boardgames-app/blob/research/rulebook-pdf-extraction/research/rulebook-pdf-extraction.md)) and feeds the open "unit of a Rule" decision in #10. Date: 2026-12-08.

The three PDFs are the Host's own copies. They and their extracted text stay on the Host's machine and are not in this repo. This file quotes only heading names and a few words at a time.

## Short answer

- **Docling works on all three Rulebooks. pymupdf4llm does not, without tuning.** Docling gives clean body text, correct page numbers, tidy keyword glossaries and working OCR. pymupdf4llm garbles Root, mixes up the two columns of Slay the Spire's glossary, and with its default settings drops 4 of Wingspan's 12 pages without any warning.
- **None of the three PDFs has bookmarks.** **None of them has publisher-numbered clauses either.** The Root PDF is the *Learning to Play* booklet. The numbered *Law of Root* is a separate document that the Host has not supplied. *Learning to Play* only points to it, for example "(9.2.9)".
- **Wingspan's PDF has no text layer.** Its text is drawn as vector outlines, so it needs OCR even though it is a "digital" PDF. Docling's automatic OCR handled it well.
- **Docling puts every heading at level 1**, so you get a flat list of headings with no tree. Sub-heading names repeat (Root has "Birdsong", "Daylight" and "Evening" under each faction), so a Rule needs a parent label from somewhere else.
- **Recommended unit of Rule**: the **smallest heading-scoped section** in Docling's JSON, with its page(s). Four fixed clean-up rules apply (see the "Recommended unit of Rule" section below). Each Rule is labelled with a heading path ("Eyrie Dynasties > Daylight"). If a future Rulebook numbers its clauses, the clause number becomes the Rule's label. That gives about **95 Rules for Slay the Spire, about 60 for Root and about 30 for Wingspan**. The median Rule is about 110 to 160 tokens and the 90th percentile about 350 to 700.

## Setup

- Machine: this Mac (Apple M3, 16 GB RAM, macOS). The Host uses the same class of machine ([#8](https://github.com/shahafashash/boardgames-app/issues/8)).
- Python 3.12 virtualenv with packages from PyPI on 2026-12-08: `docling` 2.157.0, `pymupdf4llm` 2.2, `pymupdf` 2.2. Docling's layout and table models downloaded on first use without trouble, with no HF token. The only OCR engine installed was RapidOCR, which came in as a dependency. Tesseract, EasyOCR and ocrmac were not installed.
- Both tools ran with default settings: Docling `DocumentConverter()`, and pymupdf4llm `to_markdown(page_chunks=True)`. I also ran a second pymupdf4llm pass with `force_ocr=True` on Wingspan.
- Scripts are in `research/real-rulebook-extraction-scripts/`. They take PDF paths as arguments and print only statistics:
  - `run_docling.py` and `run_pymupdf4llm.py` convert the PDFs.
  - `units.py` builds candidate Rules and reports their token sizes. Tokens are counted with tiktoken `cl100k_base`, which stands in for the real model's tokenizer.
  - `pagecheck.py` checks where Docling says each piece of text came from against the PDF.
- Output went to a scratch directory outside the repo.

## The three PDFs at a glance

| | Slay the Spire (v2.30 reprint) | Root (*Learning to Play*) | Wingspan (rulebook r23) |
|---|---|---|---|
| Pages | 24 | 24 | 12 |
| PDF bookmarks | none | none | none |
| Text layer | yes | yes, but the "Th" and "ft" ligatures have no Unicode mapping, and 9 pages carry text hidden by clipping (see the Root section) | **none**: 0 fonts on every page, text drawn as vector paths |
| Printed table of contents | yes, a two-column table with page ranges | yes, with dot leaders | no |
| Printed page number = PDF page index | yes | yes | yes |
| Publisher-numbered clauses | none | none. One cross-reference "(9.2.9)" to the *Law of Root*, and a closing line saying to read the *Law of Root* | none |
| Keyword glossary | "Abilities & Keywords", p.24, 16 entries | "Piece Glossary", p.24, 7 entries | none in this book. Wingspan's bird-power reference is in the separate Appendix, which was not supplied |
| Reference tables | contents table, quick-start table (p.22) | contents table only | score pad (p.5) |

The printed page number matches the PDF page index in all three. Docling recognised the printed page numbers as page footers and set them aside from the body text. The number matched the PDF page on 23 of 24, 19 of 20 and 11 of 12 footers. The few mismatches were footers that are not page numbers, such as a copyright line.

## Run time and memory on this machine

| Tool | Slay the Spire | Root | Wingspan | Peak memory (all three in one process) |
|---|---|---|---|---|
| Docling, defaults (auto OCR, table model) | 97.4 s (includes first-run model download and load) | 55.4 s | 38.6 s | 3.0 GB |
| pymupdf4llm, defaults (auto OCR) | 33.2 s | 6.9 s | 35.2 s | 1.7 GB |
| pymupdf4llm, `force_ocr=True` | | | 74.4 s | |

Docling took 224 s of wall time for all three, including startup. Ingestion happens once, when a Rulebook is added, so a few minutes per Game is acceptable. It should not run while the local model is answering Questions, because the two together would use too much of the 16 GB.

## Per Rulebook

### Slay the Spire

- **Heading tree**
  - Docling found 100 headings, all at level 1. They are mostly right ("Setup", "Combat Setup", "Boss Setup", "Targeting for Players", "Abilities & Keywords").
  - The noise is rarity labels picked up as headings ("Common", "Uncommon"), a garbled logo ("lay pire the The Board Game") and one bullet ("· Play").
  - pymupdf4llm guesses heading levels from font size. Page-level sections come out as `##` and subsections as `######`. The overall shape is right, but titles such as "Unlocks" and "Ascension" come out as `#` with highlight markup.
- **Reading order across columns**
  - Mostly right.
  - On p.16 (Ironclad and Defect side by side), Docling places the Ironclad's "Strength (max 8)", "Exhaust" and "Extra HP" after the Defect's subsections. Each is still its own section on the right page. But a parent worked out from reading order would be wrong.
- **Keyword glossary (p.24)**
  - Docling gives one clean paragraph per entry, "Term - definition", 16 entries. Example: "Ethereal - At end of turn, if this card is in your hand, Exhaust it."
  - pymupdf4llm interleaves the two columns. "Block" ends up inside "ALL Enemies", "Exhaust" inside "Ethereal", and loose fragments are left behind.
- **Tables**
  - The contents table comes out correctly in both tools.
  - The quick-start table (p.22) keeps its row labels and numbers, but the cells that hold only icons come out empty.
- **Sidebars and examples**
  - Boxed items come out as their own small headed sections ("Multi-hit Example", "How are Orbs different from the video game?").
  - "FAQs & Random Rules" and "Specific Card Interactions" are long prose sections (350 to 460 tokens).
- **What is lost**
  - **Inline icons.** Docling leaves about 49 gaps where an icon stood, such as "affected by Vulnerable , Weak , and Strength ." (Docling, p.24) and "Enemies can also gain ." Block, Energy and intent icons vanish.
  - **Card art and diagrams.** Docling reads text off card images and the player aid and nests it under "picture" items. **Docling's Markdown export leaves out text nested under pictures.** On this book that drops the real headings "Boss Setup" (p.11) and "Card Types" (p.7) from the Markdown. The JSON still has them, so the app must work from the JSON.
- **Page mapping**
  - Every entry in the printed contents table matches the page of the corresponding Docling heading. 16 entries match by exact name. The other 5 match a heading that is worded differently on the page, for example the contents entry "Your Area" is the heading "Your Play Area" on p.6.
  - For individual text items, 84% start with text found in the PDF's own text layer on the page Docling assigns. 13 short phrases also appear on other pages, such as "Start of combat:". The other 62 items are text Docling read off images, so the text layer cannot confirm them.

### Root (*Learning to Play*)

- **Not the clause-numbered book**
  - This PDF is the tutorial-style booklet: Walkthrough, Setup, The Map, The Cards, Battling, one section per faction, Dominance Cards, Scenarios, The Winter Map, Piece Glossary.
  - It has **no numbered clauses**. The *Law of Root*, the reference book with numbered clauses such as "9.2.9", is a separate PDF and was not tested.
- **Heading tree**
  - Docling found 72 headings, all at level 1.
  - The same sub-headings repeat under each faction. "Birdsong" appears on pp.10, 12, 15 and 17. "Daylight" appears on pp.10, 12, 16 and 18, plus a diagram label on p.7 mis-read as a heading. "Setup" appears twice.
  - "Evening" was detected on pp.11, 16 and 18 only. The Eyrie's "Evening" was missed, so its text runs on into the previous section.
  - pymupdf4llm's font-size levels give Root a **clean two-level tree**. Faction names are `#`, phases are `##`, and examples are `####`. So the parent of each section is recoverable.
  - Noise in Docling: map numbers glued to headings ("The Map 10 11 12"), a heading run into body text ("Evening f you have no roosts…", with its drop cap lost), and small words picked up as headings ("First…", "Then…", "But…").
- **Font damage**
  - The "Th" ligature has no Unicode mapping in this PDF.
  - pymupdf4llm turns it, and every full stop, into U+FFFD: **361 replacement characters**, such as "�e Keep" and "Woodland�".
  - Docling's body text is clean (59 instances of "The", 0 replacement characters in body text). Its only damage is the dot leaders of the contents page.
- **Hidden text**
  - On 9 pages (2, 5, 6, 7, 11, 12, 13, 15 and 18) the PDF contains text that is clipped out of view. PyMuPDF's default `get_text()` drops it. Docling extracts it as if it were visible.
  - Example: a copy of the p.24 piece-glossary lines ("Warriors, which can move…") turns up as text on p.5.
  - This is why only 59% of Docling's text items are found on their assigned page. 75 items match another page, and 180 match nowhere in the visible text layer. It also inflates some Root sections: "Birdsong" on p.15 grows to about 1,500 tokens.
  - The app must drop text that is clipped out of view before it builds Rules.
- **Examples and sidebars**
  - Worked examples have their own headings ("Move Example", "Battle Example", "Daylight Example", "Decree Example", "Military Operations Example").
  - Rules notes in small boxes ("A river runs through some clearings…") come out as ordinary paragraphs inside their section.
- **Piece Glossary (p.24)**: 7 entries in the form "Warriors, which…", one paragraph each in Docling, so they are easy to split.
- **What is lost**: the suit and bird icons inside sentences ("Only one card added may be a ."), all the map and walkthrough-sheet diagrams, and the drop caps (first letters).
- **Page mapping**: each section header's page is correct wherever I checked against the page image (p.3, p.5). Item-level mapping is unreliable only because of the hidden text.

### Wingspan

- **No text layer**
  - Every page reports 0 fonts and `get_text()` returns nothing.
  - Docling's default auto OCR picked this up and OCR'd all 12 pages. The result is good: "ROUND STRUCTURE" and its four numbered steps come out word-perfect.
  - Errors are rare and small, such as "BR0WN" and "NoOTE". The logo title becomes "WINGSP PAN".
- **pymupdf4llm with default settings OCR'd only 8 of the 12 pages.**
  - Pages 5, 6, 10 and 12 came out as 2 to 22 characters each, with no warning.
  - Those pages hold Round Structure, Game End and Scoring, the Option 1 action and Bird Powers.
  - `force_ocr=True` recovered them, at twice the run time.
- **Heading tree**
  - Docling found 39 headings, all at level 1. They are mostly the book's own all-caps headings ("OPTION 2. GAIN FOOD AND ACTIVATE FOREST BIRD POWERS", "WHEN YOU CHOOSE TO GAIN FOOD, DO THE FOLLOWING:", "MANAGING THE BIRDFEEDER").
  - Misses: the brown "WHEN ACTIVATED" power category on p.10 came out as a paragraph, not a heading. One designer's note was promoted to a heading.
- **Sidebars**: "DESIGNER'S NOTE:" boxes come out as separate paragraphs that start with that label, inside the section they sit beside.
- **Tables**: the score pad (p.5) comes out as a one-column list of row labels.
- **What is lost**: food, habitat and nest icons in the text ("With the die face that shows, gain 1 token…"), and the labels on the player-mat and card diagrams.
- **Page mapping**
  - Docling's OCR text was compared against pymupdf4llm's forced-OCR text of the same page. 81% of items were found on the assigned page and 2 on another page. The rest differ only through small OCR differences.
  - The section pages I checked against the page images (p.5, p.10) are right.

## Candidate units, counted

`units.py` cuts each Docling JSON at every section header. It includes text that Docling nests under pictures, because real headings such as "Boss Setup" and "OPTION 4" live there. Sizes are in cl100k tokens.

| | Raw smallest heading sections | After clean-up rules 1 and 2 (see below) | + split glossary (rule 3) | Median | 90th pct | Max |
|---|---|---|---|---|---|---|
| Slay the Spire | 100 (12 with almost no body) | 80 | **~95** | 110 | 342 | 624 (Rewards) once the 803-token glossary is split |
| Root | 73 | 54 | **~60** | 156 | 688 | 1,493 (inflated by hidden text) |
| Wingspan | 39 | 31 | **~31** (no glossary) | 157 | 443 | 636 |

pymupdf4llm's Markdown headings give similar counts (96, 66 and 44 raw), but with the text problems described above.

## Recommended unit of Rule

**A Rule is the smallest heading-scoped section of the Rulebook**: one section header from Docling's JSON plus everything up to the next header, with the page(s) it covers. Four fixed clean-up rules apply. Numbered clauses take precedence when a Rulebook has them. All three Rulebooks support this unit. A rule built on clause numbers would not work for any of them, because none of the three has numbered clauses.

1. **Fold a body-less heading into the next section.** A heading with almost no body (under about 20 tokens) becomes part of the next section's label rather than a Rule of its own.
   - Slay the Spire: "Combat Round - Enemy Turn" + "Enemy Turn".
   - Wingspan: "THE FOUR ACTIONS" + "OPTION 1. PLAY A BIRD FROM YOUR HAND".
2. **Attach examples and sidebars to the Rule before them.** Sections headed "… Example" and "DESIGNER'S NOTE" paragraphs are marked as examples ([#10](https://github.com/shahafashash/boardgames-app/issues/10) decision).
   - Root: "Move Example" goes into "Moving Around the Map".
   - Slay the Spire: "Multi-hit Example" goes into "Multi-hits".
3. **One Rule per keyword-glossary entry; one Rule per reference table** (#10 decision).
   - Slay the Spire's "Abilities & Keywords" becomes 16 Rules, such as "Ethereal" and "Scry X".
   - Root's "Piece Glossary" becomes 7, such as "Warriors" and "Ruins".
   - Slay the Spire's quick-start table becomes one Rule.
4. **Label every Rule with a heading path, because Docling's headings are flat.** The parent comes from the largest-font headings (pymupdf4llm's levels are clean for Root) or from the printed contents table. An Owner confirms the list when adding the Rulebook. The lists are short: 30 to 100 lines per Rulebook.
   - Root: "Eyrie Dynasties > Daylight", p.12–13, is distinct from "Vagabond > Daylight", p.18.
   - Slay the Spire: "Combat Setup > Boss Setup", p.11.
   - Wingspan: "Option 2. Gain Food… > Managing the Birdfeeder", p.7.

**Numbered clauses.** Where a Rulebook numbers its clauses (the *Law of Root*, when an Owner adds it), each numbered heading is the smallest heading section, so the same rule gives one Rule per clause. Its number ("9.2.9") becomes the Rule's label, and cross-references such as "(9.2.9)" in *Learning to Play* can link to it. This part is **untested**: no numbered Rulebook was available.

**Long Rules.** Some Rules are long, notably Root's faction "Daylight" and "Birdsong" sections, which run 500 to 900 tokens even without hidden text. They still fit easily in the model's context. Retrieval may index them in smaller pieces, but the answer should cite the whole Rule and its page.

## What the ingestion pipeline must do (from this test)

- Use **Docling's JSON, not its Markdown**. The Markdown export leaves out text Docling nests under pictures, including real headings.
- Leave **auto OCR on**. "Digital" Rulebooks can still have no text layer (Wingspan). If pymupdf4llm is ever used, run it with `force_ocr` on pages that have no fonts.
- **Drop text that is clipped out of view** (Root). It creates duplicate Rules with the wrong pages.
- Keep the **page image** next to each Rule. All three books lose inline icons, and in Slay the Spire icons carry rules meaning (Block, Energy, enemy intents).
- Expect to throw away a few junk headings per book: logos, diagram labels, map numbers and rarity labels. The Owner check in clean-up rule 4 covers this.

## Open points

- The *Law of Root* (numbered clauses) and the Wingspan Appendix (bird-power glossary) were not supplied. Test them when an Owner adds them, to confirm the numbered-clause and glossary cases.
- These tests do not show whether a heading tree worked out automatically (font size plus the contents table) is good enough without an Owner check. Root suggests yes, Wingspan suggests no.
