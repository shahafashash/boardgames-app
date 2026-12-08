"""List the Law-of-Root clause references printed in the Learning to Play booklet (visible text layer only).
Usage: booklet_refs.py BOOKLET.pdf OUT.json  -- writes [{ref, page}]; prints the refs (numbers only)."""
import sys, re, json, pymupdf
d = pymupdf.open(sys.argv[1]); out = []
ref = re.compile(r"(?<![\d.])((?:\d+|[A-Z])\.\d+(?:\.\d+)*(?:\.[IVX]+)?(?:\.[a-z])?)(?![\d])")
for i, pg in enumerate(d):
    t = pg.get_text()                       # default get_text drops text clipped out of view
    for m in ref.finditer(t):
        ctx = t[max(0, m.start() - 12): m.end() + 2].replace("\n", " ")
        out.append({"ref": m.group(1), "page": i + 1, "ctx": ctx})
json.dump(out, open(sys.argv[2], "w"))
for o in out: print(o["page"], o["ref"], repr(o["ctx"][-20:]))
