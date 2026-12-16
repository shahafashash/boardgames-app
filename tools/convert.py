"""Turns a Rulebook's PDF into Docling's JSON and page images. The app cuts the JSON into Rules.

    python convert.py IN.pdf OUT.json PAGES_DIR

It also keeps an image of each page, PAGES_DIR/<page>.webp, for reading a Rule beside its page.

Prints one JSON object a line: {"pages": n} once the PDF is open, {"blank": [...]} naming pages with
nothing printed on them (any other page without words couldn't be read), and {"error": "locked" | "damaged"}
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


# A page's short side in pixels, sharp when a phone enlarges it, and the most its long side gets.
SHORT_SIDE, LONG_SIDE = 1600, 2400


def draw(opened, folder: Path):
    """An image of each page, as it is printed (the same box Docling gives positions in).
    Returns the numbers of the pages with nothing printed on them."""
    folder.mkdir(parents=True, exist_ok=True)
    blank = []
    for number, page in enumerate(opened, start=1):
        width, height = page.get_size()
        scale = min(SHORT_SIDE / min(width, height), LONG_SIDE / max(width, height))
        image = page.render(scale=scale).to_pil()
        image.save(folder / f"{number}.webp", quality=80)
        darkest, lightest = image.convert("L").getextrema()
        if lightest - darkest < 16:
            blank.append(number)
    return blank


def main(pdf: str, out: str, pages_dir: str) -> int:
    import pypdfium2

    try:
        opened = pypdfium2.PdfDocument(pdf)
        pages = len(opened)
        say(pages=pages)
        say(blank=draw(opened, Path(pages_dir)))
        opened.close()
    except pypdfium2.PdfiumError as problem:
        say(error="locked" if "password" in str(problem).lower() else "damaged")
        return 2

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
    sys.exit(main(sys.argv[1], sys.argv[2], sys.argv[3]))
