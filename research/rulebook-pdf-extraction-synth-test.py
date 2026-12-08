"""Build a synthetic two-column, rulebook-like PDF (invented text, not real rules),
then extract it with pymupdf4llm, both as digital and as a rasterised 'scan'."""
import sys, json
import pymupdf, pymupdf4llm

out = sys.argv[1]
doc = pymupdf.open()
W, H = 595, 842
colw = (W - 3 * 40) / 2
lorem = ("This is placeholder body text for an invented card game section. " * 6).strip()
sections = [
    ("1. Setup", ["1.1 Shuffle the deck", "1.2 Place tokens"]),
    ("2. Turn Structure", ["2.1 Draw phase", "2.2 Play phase"]),
    ("3. Combat", ["3.1 Block", "3.2 Damage"]),
]
toc = []
for p, (h1, subs) in enumerate(sections, start=1):
    page = doc.new_page(width=W, height=H)
    page.insert_text((40, 60), h1, fontsize=22, fontname="hebo")
    toc.append([1, h1, p])
    for c, sub in enumerate(subs):
        x = 40 + c * (colw + 40)
        page.insert_text((x, 100), sub, fontsize=14, fontname="hebo")
        toc.append([2, sub, p])
        page.insert_textbox(pymupdf.Rect(x, 110, x + colw, 400), lorem, fontsize=10)
    # sidebar box spanning the page
    r = pymupdf.Rect(40, 450, W - 40, 560)
    page.draw_rect(r, color=(0, 0, 0), fill=(0.9, 0.9, 0.9))
    page.insert_textbox(r + (8, 8, -8, -8), "EXAMPLE: a sidebar with an example of play. See page 3.", fontsize=10)
    page.insert_text((W / 2 - 10, H - 30), str(p), fontsize=9)  # footer page number
doc.set_toc(toc)
doc.save(out + "/digital.pdf")

# 'scanned' copy: each page rendered to an image, no text layer
scan = pymupdf.open()
for page in doc:
    pix = page.get_pixmap(dpi=150)
    sp = scan.new_page(width=W, height=H)
    sp.insert_image(sp.rect, pixmap=pix)
scan.save(out + "/scanned.pdf")

for name in ("digital", "scanned"):
    chunks = pymupdf4llm.to_markdown(out + f"/{name}.pdf", page_chunks=True)
    print(f"===== {name}: {len(chunks)} chunks; keys={sorted(chunks[0].keys())}")
    for ch in chunks[:2]:
        print("-- metadata page:", ch["metadata"].get("page_number", ch["metadata"].get("page")), "toc_items:", ch.get("toc_items"))
        print(ch["text"][:900])
print("get_toc:", pymupdf.open(out + "/digital.pdf").get_toc())
