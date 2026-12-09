"""Turn one Rulebook PDF into Docling JSON and one PNG per page.

    python docling_extract.py OUT_DIR PDF

The app runs this (src/server/rulebook/docling.ts) and reads back:
  OUT_DIR/doc.json      the DoclingDocument, without embedded images
  OUT_DIR/page-N.png    the image of page N (1-based), at 144 DPI
Exit code 0 means success; anything else is a failed import, with the reason
on stderr. The behaviour tests replace this script with test/fake-docling.mjs,
which keeps the same contract.

Docling's defaults are what the app wants: OCR runs automatically on pages
with no text layer, and table structure is on. Never use the Markdown export:
it drops text nested under pictures, including real headings.
"""

import json
import sys
from pathlib import Path

from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling_core.types.doc import ImageRefMode

IMAGES_SCALE = 2.0  # 72 DPI × 2


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: docling_extract.py OUT_DIR PDF", file=sys.stderr)
        return 2
    out, pdf = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)

    options = PdfPipelineOptions(generate_page_images=True, images_scale=IMAGES_SCALE)
    converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})
    result = converter.convert(pdf)
    doc = result.document

    for page_no, page in doc.pages.items():
        if page.image is not None and page.image.pil_image is not None:
            page.image.pil_image.save(out / f"page-{page_no}.png")
        page.image = None  # ImageRefMode only covers pictures; drop the page images from the JSON too
    doc.save_as_json(out / "doc.json", image_mode=ImageRefMode.PLACEHOLDER, indent=0)

    print(json.dumps({"status": str(result.status), "pages": len(doc.pages)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
