"""Turn Rulebook PDFs into Docling JSON and one PNG per page.

    python docling_extract.py OUT_DIR PDF [OUT_DIR PDF ...]

The app runs this once per import, for every document being imported
(src/server/rulebook/docling.ts), so Docling's models load once. For each
pair it writes:
  OUT_DIR/doc.json      the DoclingDocument, without embedded images
  OUT_DIR/page-N.png    the image of page N (1-based), at 144 DPI
and prints one JSON line {"pdf", "pages", "ocr"} to stdout. Documents are
converted in order and the run stops at the first one Docling cannot read:
exit code 0 means every document succeeded; anything else is a failed import,
with the reason on stderr (the documents without a doc.json are the ones not
read). The behaviour tests replace this script with test/fake-docling.mjs,
which keeps the same contract.

OCR runs only where a page has no text layer (a scanned page): a document
whose every page has text is converted without OCR, which is what makes most
Rulebooks fast, since otherwise Docling also reads every picture's bitmap
area. A document with any page lacking text is converted with Docling's OCR
on (Docling has no per-page switch; its OCR still skips regions that have
PDF text). Table structure is always on. Never use the Markdown export: it
drops text nested under pictures, including real headings.
"""

import json
import sys
from pathlib import Path

import pypdfium2 as pdfium
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling_core.types.doc import ImageRefMode

IMAGES_SCALE = 2.0  # 72 DPI × 2
# A page with fewer characters in its text layer than this is read by OCR.
MIN_TEXT_CHARS = 10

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


def pages_without_text(pdf: Path) -> int:
    """How many pages have no text layer (scanned pages)."""
    document = pdfium.PdfDocument(str(pdf))
    try:
        missing = 0
        for index in range(len(document)):
            page = document[index]
            text = page.get_textpage()
            if text.count_chars() < MIN_TEXT_CHARS:
                missing += 1
            text.close()
            page.close()
        return missing
    finally:
        document.close()


def extract(out: Path, pdf: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    ocr = pages_without_text(pdf) > 0
    result = converter(ocr).convert(pdf)
    doc = result.document

    for page_no, page in doc.pages.items():
        if page.image is not None and page.image.pil_image is not None:
            page.image.pil_image.save(out / f"page-{page_no}.png")
        page.image = None  # ImageRefMode only covers pictures; drop the page images from the JSON too
    doc.save_as_json(out / "doc.json", image_mode=ImageRefMode.PLACEHOLDER, indent=0)
    return {"pdf": str(pdf), "status": str(result.status), "pages": len(doc.pages), "ocr": ocr}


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
