"""Finds text a PDF holds but clips out of view, and blanks it in Docling's JSON (#14).

Booklets cut from larger layouts keep the words outside the cut, and Docling reads them as printed.
"""

import ctypes

import pypdfium2.raw as raw


def clipped_away(obj) -> bool:
    """Whether a page object lies wholly outside what its clip path lets through."""
    path = raw.FPDFPageObj_GetClipPath(obj.raw)
    if not path:
        return False
    left, bottom, right, top = obj.get_bounds()
    for i in range(max(raw.FPDFClipPath_CountPaths(path), 0)):
        xs, ys = [], []
        for j in range(raw.FPDFClipPath_CountPathSegments(path, i)):
            x, y = ctypes.c_float(), ctypes.c_float()
            raw.FPDFPathSegment_GetPoint(raw.FPDFClipPath_GetPathSegment(path, i, j), x, y)
            xs.append(x.value)
            ys.append(y.value)
        if xs and (right <= min(xs) or left >= max(xs) or top <= min(ys) or bottom >= max(ys)):
            return True
    return False


def flat(text: str) -> str:
    return "".join(text.split()).casefold()


def words_of(page):
    """The page's text in view and out of it, each run together."""
    seen, unseen = [], []
    textpage = page.get_textpage()
    for obj in page.get_objects(filter=[raw.FPDF_PAGEOBJ_TEXT], max_depth=8):
        size = raw.FPDFTextObj_GetText(obj.raw, textpage.raw, None, 0)
        buffer = ctypes.create_string_buffer(max(size, 2))
        raw.FPDFTextObj_GetText(obj.raw, textpage.raw, ctypes.cast(buffer, ctypes.POINTER(raw.FPDF_WCHAR)), size)
        text = buffer.raw.decode("utf-16-le", "ignore").split("\0")[0]
        (unseen if clipped_away(obj) else seen).append(text)
    textpage.close()
    return flat("".join(seen)), flat("".join(unseen))


def blank_hidden(pdf, document: dict) -> None:
    """Empties every text of Docling's `document` that is only found out of view on its page."""
    pages = {}
    for item in document.get("texts", []):
        if not item.get("prov"):
            continue
        number = item["prov"][0]["page_no"]
        if number not in pages:
            pages[number] = words_of(pdf[number - 1])
        seen, unseen = pages[number]
        words = flat(item.get("text", ""))
        if len(words) >= 3 and words in unseen and words not in seen:
            item["text"] = ""
            item.pop("marker", None)
