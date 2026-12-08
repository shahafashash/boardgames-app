# How well can Rulebook PDFs be turned into Rules?

Research for issue #3 (map: #1). Date: 2026-12-08.

## Short answer

Well enough, with self-hostable tools, **as long as a Rule is defined as "a heading-scoped section of text with a page number"**, not as a numbered clause.

- **Digital Rulebooks**: headings, reading order across columns, and page numbers survive reliably. Bookmarks (the PDF outline), when the publisher included them, give an exact heading tree with page numbers.
- **Scanned Rulebooks**: an OCR step is needed. After OCR, the text and page numbers survive. Heading levels become approximate, and bookmarks are gone.
- **Lost in every case**: inline icons (energy, block and similar symbols become nothing or noise), the meaning of images and diagrams, and sometimes the tail of a sidebar or boxed text. Cross-references like "see page 12" survive as plain text only, not as links.

**Recommendation**: use **Docling** (MIT, runs locally, built-in OCR, structured JSON with page provenance, heading-aware chunker) as the default ingestion step. Keep **PyMuPDF / pymupdf4llm** as a fast path for digital PDFs if its AGPL licence is acceptable for a private app. The app should store each Rule as `{heading path, text, page number(s)}` and let a Member see the original page image next to it, because icons and diagrams do not survive extraction.

## Slay the Spire Rulebook: not tested

I found no publisher-hosted PDF of the Slay the Spire board game Rulebook.
- The publisher (Contention Games) points backers to its BoardGameGeek page for "downloading the rulebook" ([BackerKit project updates](https://slaythespire.backerkit.com/hosted_preorders/project_updates)). BGG file downloads need an account, so I did not fetch one.
- The only direct PDF that search turned up is a copy on a personal university web page (`m102.nthu.edu.tw/~s102061202/STS_KS_Rulebook.pdf`), which is not a legitimate publisher source. I did not download it.

**Follow-up for the group**: an Owner can download the official PDF from BGG and run the same pipeline on it to confirm these findings. The test script is `research/rulebook-pdf-extraction-synth-test.py`.

## Tools compared (primary sources)

| Tool | Licence | Scanned PDFs / OCR | Structure it outputs | Notes |
|---|---|---|---|---|
| **Docling** | MIT for the code. "individual models follow their own licenses" ([repo](https://github.com/docling-project/docling)) | Built in. Engines: RapidOCR, Nemotron-OCR, EasyOCR, ocrmac (Apple Vision), tesseract-CLI, tesserocr. `--ocr-mode full_page` forces OCR. Pages with a broken text layer can be re-OCR'd (`replace_broken_text_layer`, off by default) ([OCR docs](https://docling-project.github.io/docling/concepts/OCR/)) | DoclingDocument: a `body` tree in reading order. Headers and footers go to a separate `furniture` tree. Headings own their child items. Bounding-box provenance "if available" ([DoclingDocument docs](https://docling-project.github.io/docling/concepts/docling_document/)). Exports Markdown, HTML, lossless JSON, DocTags ([repo](https://github.com/docling-project/docling)) | "Advanced PDF understanding incl. page layout, reading order, table structure… image classification". "Local execution… air-gapped environments" ([repo](https://github.com/docling-project/docling)). HierarchicalChunker makes one chunk per element and attaches "headers and captions". HybridChunker splits or merges chunks by token count for the embedding model ([chunking docs](https://docling-project.github.io/docling/concepts/chunking/)) |
| **Marker** | Code Apache-2.0. Model weights use a modified AI Pubs Open Rail-M licence: free for research, personal use and startups under $5M ([repo](https://github.com/datalab-to/marker)) | OCR through the Surya model. `--force_ocr` OCRs every page ([repo](https://github.com/datalab-to/marker)) | Markdown, JSON (a tree of blocks), flat "chunks". `--paginate_output` adds page separators. Removes headers and footers. Its benchmarks claim it "preserves multi-column reading order" ([repo](https://github.com/datalab-to/marker)) | Runs on GPU, CPU or MPS. Optional `--use_llm` can call a local Ollama model ([repo](https://github.com/datalab-to/marker)). Heavier than PyMuPDF |
| **PyMuPDF + pymupdf4llm** | AGPL or commercial ([about](https://pymupdf.readthedocs.io/en/latest/about.html)) | Has OCR hooks ("OCR API… Tesseract", "Hybrid OCR based on page content analysis") ([about](https://pymupdf.readthedocs.io/en/latest/about.html)). In my test it suggested RapidOCR and used it once installed (see below) | Markdown, JSON or TXT. Layout analysis "without any GPU requirement" ([pymupdf4llm](https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/)). Headings come from font size (`IdentifyHeaders`) or from the PDF bookmarks (`TocHeaders`), which "will not identify any headers" when there are no bookmarks ([API](https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/api.html)) | Fastest and lightest. `page_chunks=True` gives one chunk per page with the page's bookmark entries attached (observed in my test) |
| **Unstructured** (open source) | Apache-2.0 ([repo](https://github.com/Unstructured-IO/unstructured)) | Needs system `tesseract` + `poppler` for PDFs ([repo](https://github.com/Unstructured-IO/unstructured)). Strategies: `fast` (rule-based, "not recommended for image-based file types"), `hi_res` (layout model), `ocr_only`, `auto` ([strategies](https://docs.unstructured.io/open-source/concepts/partitioning-strategies)) | Typed elements. `hi_res` for "use cases highly sensitive to correct classifications" ([strategies](https://docs.unstructured.io/open-source/concepts/partitioning-strategies)) | More system dependencies. Nothing it offers here beats Docling |
| **OCRmyPDF** (pre-processing step) | MPL-2.0 ([repo](https://github.com/ocrmypdf/OCRmyPDF)) | Tesseract. "adds an OCR text layer to scanned PDF files". Deskew and clean, `--rotate-pages`, PDF/A output ([repo](https://github.com/ocrmypdf/OCRmyPDF)) | A searchable PDF, not structure | Optional: turns a scan into a "digital" PDF that any tool above can then read. Also useful for showing the original page in the app |

Not verified here: accuracy numbers for specific Rulebooks. Each project publishes its own benchmarks on non-Rulebook documents (papers, reports), so treat those as indicative only.

## Hands-on test (synthetic PDF, pymupdf4llm)

With no legitimate Slay the Spire PDF, I built a 3-page synthetic "Rulebook" with invented placeholder text. It had numbered H1 and H2 headings, two columns per page, a shaded full-width sidebar ending in "See page 3.", footer page numbers, and PDF bookmarks. I also made a rasterised copy (images only, no text layer) to stand in for a scan. Script: `research/rulebook-pdf-extraction-synth-test.py`. Run with PyMuPDF / pymupdf4llm from PyPI (Dec 2026); RapidOCR was installed for the scanned run.

Observed:

- **Digital copy**
  - Headings came out as `#` / `##` with the numbering kept ("1. Setup", "1.1 Shuffle the deck").
  - The two columns came out in the right order.
  - Footer page numbers were dropped.
  - Each per-page chunk carried its page number and the bookmark entries for that page (`toc_items`).
  - `get_toc()` returned the full heading tree with page numbers.
  - **The sidebar's last sentence "See page 3." was missing** from the Markdown, although plain `get_text()` contained it.
- **Scanned copy without OCR**: empty text. Bookmarks gone.
- **Scanned copy with RapidOCR**
  - The body text was accurate and the numbering was kept.
  - Heading levels were inconsistent between pages: `#`/`######` on page 1, `###`/`#####` on page 2.
  - No bookmarks.
  - The sidebar tail was again truncated ("See" / "Se").

Lesson: numbered headings and page numbers are dependable anchors. Heading *levels* from scans are not. Boxed or sidebar text can lose content, so keep the raw page text or page image as a fallback.

## What structure survives, and what that means for a Rule

| Structure | Digital PDF | Scanned PDF (after OCR) |
|---|---|---|
| Body text, multi-column reading order | Yes (Docling, Marker, pymupdf4llm all claim it; seen in test) | Yes, with OCR errors possible |
| Headings | Yes. Levels from font size or bookmarks | Text yes. Levels unreliable |
| Section numbering (if the Rulebook prints it) | Yes, as text | Yes, as text |
| Page number of each chunk | Yes | Yes |
| PDF bookmarks (exact heading tree) | Only if the publisher added them | No |
| Headers and footers | Separated or dropped (Docling `furniture`, Marker, pymupdf4llm) | Same |
| Sidebars, examples, callout boxes | Usually extracted. Can be cut short or placed out of order | Same, worse |
| Inline icons / symbols in text | Lost or garbled (they are images or custom glyphs) | Lost |
| Diagrams and illustrations | Only as images. Docling can classify them. No meaning | Same |
| Cross-refs ("see p. 12") | Plain text only | Plain text only |
| Tables (e.g. card or enemy reference) | Docling, Marker and pymupdf4llm all extract tables | Possible, less reliable |

**So a Rule should be**: the smallest heading-scoped section (heading path plus its text), carrying its page number(s). The heading path looks like "Combat > Block". Do not rely on publisher numbering: many Rulebooks have none, and it is just text when they do. A Question's answer can then cite "Combat > Block, p. 7", and the app can show that page's image. This fills the gap for icons and diagrams and lets Members check the answer against the original.

## Open points for later tickets

- Whether one ingestion pipeline (Docling) fits on the home machine next to the local model (RAM/GPU). This depends on the hardware and model research.
- Whether an Owner should check or correct the extracted heading tree when adding a Rulebook. This is likely needed for scans.
- Confirm all of this on the real Slay the Spire Rulebook once an Owner supplies the PDF.
