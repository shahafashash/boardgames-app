"""Turns a Rulebook's PDF into Docling's JSON. That is all Python does; the app cuts it into Rules.

    python convert.py IN.pdf OUT.json

Prints one JSON object a line: {"pages": n} once the PDF is open, and {"error": "locked" | "damaged"}
when it can't be read. The app (src/server/rulebooks/converter.ts) reads those lines and the exit code.
"""

import json
import os
import sys
from pathlib import Path

# Nothing is fetched at the table.
os.environ.setdefault("HF_HUB_OFFLINE", "1")


def say(**message):
    print(json.dumps(message), flush=True)


def main(pdf: str, out: str) -> int:
    import pypdfium2

    try:
        opened = pypdfium2.PdfDocument(pdf)
        pages = len(opened)
        opened.close()
    except pypdfium2.PdfiumError as problem:
        say(error="locked" if "password" in str(problem).lower() else "damaged")
        return 2
    say(pages=pages)

    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    from hidden import blank_hidden

    options = PdfPipelineOptions()
    models = Path(__file__).resolve().parent / "models"
    if models.is_dir():
        options.artifacts_path = models
    converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})
    document = converter.convert(pdf).document
    exported = document.export_to_dict()
    opened = pypdfium2.PdfDocument(pdf)
    blank_hidden(opened, exported)
    opened.close()
    Path(out).write_text(json.dumps(exported), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
