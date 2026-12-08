"""Ground-truth list of clause ids in the Law of Root, from the PDF's own visible text layer (PyMuPDF).
Usage: truth.py LAW.pdf OUT.json
Writes [{id, kind, page, lead, body}] to OUT.json (lead = first words after the number, body = the visible text up to the next id, for matching only;
keep OUT.json outside the repo). Prints counts only.
Layout facts this relies on (measured): section titles are ~18-21pt ("9. Vagabond", "A. Advanced Setup");
sub-section headings are 12pt ("9.2 Faction Rules..."); every clause line starts with a 6pt number span
("9.2.9", "G.4", or a relative "II" / "b" that hangs off the previous clause). Two columns per page."""
import sys, re, json, collections, pymupdf

d = pymupdf.open(sys.argv[1]); out = []
P = r"(?:\d+|[A-Z])"
sec_re, head_re = re.compile(rf"^\s*({P})\.\s+\S"), re.compile(rf"^\s*({P}\.\d+)\s+\S")
clause_re = re.compile(rf"^\s*({P}(?:\.\d+){{1,2}})\s+\S")
roman_re, letter_re = re.compile(r"^\s*([IVX]+)\s+\S"), re.compile(r"^\s*([a-z])\s+\S")
last_clause = last_roman = None
cur = None                                  # the id whose body the following lines belong to
for i, pg in enumerate(d):
    if i == 0: continue                       # contents page
    lines = []
    for b in pg.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            lines.append((l["bbox"][0] > pg.rect.width / 2, l["bbox"][1], l))
    lines.sort(key=lambda t: (t[0], t[1]))   # left column top-down, then right column
    for _, _, l in lines:
        sp = l["spans"]; t = "".join(s["text"] for s in sp); sz = round(sp[0]["size"], 1)
        lead = " ".join(t.split()[1:6])
        n0 = len(out)
        if i + 1 >= 30: cur = None           # credits, index, key-rules summary
        if sz >= 17 and (m := sec_re.match(t)):
            out.append({"id": m.group(1), "kind": "section", "page": i + 1, "lead": lead})
        elif sz == 12.0 and (m := head_re.match(t)):
            out.append({"id": m.group(1), "kind": "heading", "page": i + 1, "lead": lead})
        elif sz == 6.0 and (m := clause_re.match(t)):
            last_clause, last_roman = m.group(1), None
            out.append({"id": last_clause, "kind": "clause", "page": i + 1, "lead": lead})
        elif sz == 6.0 and (m := roman_re.match(t)) and last_clause:
            last_roman = f"{last_clause}.{m.group(1)}"
            out.append({"id": last_roman, "kind": "subclause", "page": i + 1, "lead": lead})
        elif sz == 6.0 and (m := letter_re.match(t)) and last_roman:
            out.append({"id": f"{last_roman}.{m.group(1)}", "kind": "subsubclause", "page": i + 1, "lead": lead})
        if len(out) > n0: cur = out[-1]; cur["body"] = ""
        if cur is not None and sz not in (11.0,):   # 11pt = page number
            cur["body"] += t + " "
json.dump(out, open(sys.argv[2], "w"))
print("by kind", collections.Counter(o["kind"] for o in out))
ids = [o["id"] for o in out]
print("total", len(ids), "unique", len(set(ids)), "duplicates", [k for k, v in collections.Counter(ids).items() if v > 1][:20])
print("pages with clauses", sorted({o["page"] for o in out}))
