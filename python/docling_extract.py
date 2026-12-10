"""Turn Rulebook PDFs into Docling JSON and one PNG per page.

    python docling_extract.py OUT_DIR PDF [OUT_DIR PDF ...]

The app runs this once per import, for every document being imported
(src/server/rulebook/docling.ts), so Docling's models load once. For each
pair it writes:
  OUT_DIR/doc.json      the DoclingDocument, without embedded images
  OUT_DIR/page-N.png    the image of page N (1-based), at 144 DPI
and prints one JSON line {"pdf", "pages", "ocr"} to stdout ("ocr": the pages
read by OCR). Documents are converted in order and the run stops at the first
one Docling cannot read: exit code 0 means every document succeeded; anything
else is a failed import, with the reason on stderr (the documents without a
doc.json are the ones not read). The behaviour tests replace this script with
test/fake-docling.mjs, which keeps the same contract.

Where the time goes, and what is left out to save it (docling 2.157, MacBook
Air M3, 16 GB):
- OCR runs only on the pages that have no text layer (scanned pages, or a
  cover whose title is drawn as shapes). Docling has no per-page switch: with
  OCR on it reads every picture's bitmap area on every page, which took 131 of
  the 147 s Slay the Spire's Rulebook needed, for the sake of its one textless
  cover. So OCR is on for a document with any textless page, and the OCR step
  skips the pages that have text (`_ocr_textless_pages_only`).
- Docling encodes every page image into a PNG data URI for the JSON (about half
  a second a page), which this script then strips. `_page_image_ref` keeps the
  image without encoding it; `save_pages` writes each PNG once.
- Table structure (needed for reference tables) and the layout model always
  run; they are most of what remains.
Never use the Markdown export: it drops text nested under pictures, including
real headings.
"""

import json
import sys
from pathlib import Path

import pypdfium2 as pdfium
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.models.base_ocr_model import BaseOcrModel
from docling_core.types.doc import ImageRef, ImageRefMode, Size

IMAGES_SCALE = 2.0  # 72 DPI × 2
# A page with fewer characters in its text layer than this is read by OCR.
MIN_TEXT_CHARS = 10
# zlib level for page images: about the size of the default (6) in half the time.
PNG_COMPRESSION = 3

# The pages (1-based) of the document being converted that OCR reads.
_textless_pages: set[int] = set()
_ocr_rects = BaseOcrModel.get_ocr_rects


def _ocr_textless_pages_only(self: BaseOcrModel, page):
    """Docling's OCR regions for a textless page; none for a page with a text layer."""
    return _ocr_rects(self, page) if page.page_no in _textless_pages else []


def _page_image_ref(cls, image, dpi: int):
    """A page image as Docling keeps it, without the PNG data URI it would encode for the JSON."""
    ref = cls(mimetype="image/png", dpi=dpi, size=Size(width=image.width, height=image.height), uri=Path("page.png"))
    ref._pil = image
    return ref


# Both hooks are what the pinned docling 2.157 calls: every OCR engine asks
# get_ocr_rects which regions to read, and the PDF pipeline makes page images
# with ImageRef.from_pil (picture and table images stay off).
BaseOcrModel.get_ocr_rects = _ocr_textless_pages_only
ImageRef.from_pil = classmethod(_page_image_ref)

# One converter per OCR setting, made on first use and kept for the whole run,
# so the layout and table models load once however many documents there are.
_converters: dict[bool, DocumentConverter] = {}


def converter(ocr: bool) -> DocumentConverter:
    if ocr not in _converters:
        options = PdfPipelineOptions(
            generate_page_images=True,
            images_scale=IMAGES_SCALE,
            do_ocr=ocr,
            do_table_structure=True,
        )
        _converters[ocr] = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})
    return _converters[ocr]


def textless_pages(pdf: Path) -> set[int]:
    """The pages (1-based) whose text layer has too few characters to read: scanned pages."""
    document = pdfium.PdfDocument(str(pdf))
    try:
        missing = set()
        for index in range(len(document)):
            page = document[index]
            text = page.get_textpage()
            if text.count_chars() < MIN_TEXT_CHARS:
                missing.add(index + 1)
            text.close()
            page.close()
        return missing
    finally:
        document.close()


def convert(pdf: Path):
    """Docling's conversion of the PDF, with OCR on its textless pages only."""
    _textless_pages.clear()
    _textless_pages.update(textless_pages(pdf))
    return converter(bool(_textless_pages)).convert(pdf)


def save_pages(out: Path, doc) -> None:
    """Writes each page's image as page-N.png and drops it from the document."""
    for page_no, page in doc.pages.items():
        if page.image is not None and page.image.pil_image is not None:
            page.image.pil_image.save(out / f"page-{page_no}.png", compress_level=PNG_COMPRESSION)
        page.image = None  # ImageRefMode only covers pictures; drop the page images from the JSON too


def extract(out: Path, pdf: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    result = convert(pdf)
    doc = result.document
    save_pages(out, doc)
    doc.save_as_json(out / "doc.json", image_mode=ImageRefMode.PLACEHOLDER, indent=0)
    return {"pdf": str(pdf), "status": str(result.status), "pages": len(doc.pages), "ocr": sorted(_textless_pages)}


def main() -> int:
    args = sys.argv[1:]
    if not args or len(args) % 2 != 0:
        print("usage: docling_extract.py OUT_DIR PDF [OUT_DIR PDF ...]", file=sys.stderr)
        return 2
    for out, pdf in zip(args[0::2], args[1::2]):
        print(json.dumps(extract(Path(out), Path(pdf))), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
