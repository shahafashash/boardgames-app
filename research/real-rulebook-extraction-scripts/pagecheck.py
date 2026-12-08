"""Check Docling page provenance: for each text item, is its opening text found on the page Docling assigns,
in a reference text per page? Prints counts only. Usage:
  pagecheck.py DOC.docling.json PDF                 # reference = PyMuPDF get_text() of each page
  pagecheck.py DOC.docling.json --p4l DOC.p4l.json  # reference = pymupdf4llm per-page text (e.g. forced OCR)"""
import sys, json, re
d = json.load(open(sys.argv[1]))
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
if sys.argv[2] == "--p4l":
    ref = {i + 1: norm(c["text"]) for i, c in enumerate(json.load(open(sys.argv[3])))}
else:
    import pymupdf
    ref = {i + 1: norm(p.get_text()) for i, p in enumerate(pymupdf.open(sys.argv[2]))}
ok = other = missing = 0; bad = []
for t in d["texts"]:
    if not t.get("prov") or t.get("label") in ("page_footer", "page_header"): continue
    key = norm(t.get("text", ""))[:25]
    if len(key) < 12: continue
    pg = t["prov"][0]["page_no"]
    if key in ref.get(pg, ""): ok += 1
    elif any(key in v for v in ref.values()): other += 1; bad.append((pg, t.get("label")))
    else: missing += 1
tot = ok + other + missing
print(f"items={tot} on_assigned_page={ok} ({100*ok/tot:.1f}%) found_on_other_page={other} not_found_anywhere={missing}")
if bad: print("mismatches (assigned page, label):", bad[:10])
