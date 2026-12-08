"""Do clause references resolve to extracted clause ids?
Usage: refs.py LAW.docling.json TRUTH.json [BOOKLET.docling.json]
Collects references such as "(9.2.9)", "See 1.1.2", "4.3.5.II", "3.3.1.I-II" from Docling's text (body pages,
the index pp.30-31 and the Key Rules page 32 of the Law, and the whole booklet if given) and checks each against
the set of ids found by clauses.py's rules (the text-layer truth ids, all of which Docling reproduced).
Prints counts and the unresolved references only."""
import sys, re, json, collections
d, T = json.load(open(sys.argv[1])), {o["id"] for o in json.load(open(sys.argv[2]))}
P = r"(?:\d+|[A-Z])"
ref = re.compile(rf"(?<![\w.])({P}\.\d+(?:\.\d+)?(?:\.[IVX]+)?(?:\.[a-z])?)(?:\s*[–-]\s*([IVX]+|\d+))?(?![\w])")
def item_text(t): return (f"{t['marker']} " if t.get("marker") else "") + (t.get("text") or "")
def scan(doc, where):
    res = collections.defaultdict(list)
    texts = [(t["prov"][0]["page_no"], item_text(t)) for t in doc["texts"] if t.get("prov")]
    texts += [(t["prov"][0]["page_no"], " ".join(c["text"] for c in t["data"]["table_cells"])) for t in doc["tables"]]
    for page, txt in texts:
        zone = where(page)
        if not zone: continue
        lead = re.match(rf"^\s*{P}(?:\.\d+)+\s", txt)            # skip the item's own leading number
        body = txt[lead.end():] if lead else txt
        for m in ref.finditer(body):
            res[zone].append((m.group(1), m.group(2), page))
    return res
def report(res):
    for zone, refs in res.items():
        ok = [r for r in refs if r[0] in T]; bad = [r for r in refs if r[0] not in T]
        # ranges like 3.3.1.I-II or 2.2.1-3: check the end of the range too
        rng = [r for r in ok if r[1]]
        rng_bad = [r for r in rng if (r[0].rsplit(".", 1)[0] + "." + r[1]) not in T]
        print(f"{zone}: {len(refs)} references, {len(set(r[0] for r in refs))} distinct; resolve={len(ok)} "
              f"({100*len(ok)/max(1,len(refs)):.1f}%); ranges={len(rng)} (range end unresolved: {len(rng_bad)})")
        if bad: print("   unresolved:", sorted({(r[0], r[2]) for r in bad})[:30])
        if rng_bad: print("   bad range ends:", rng_bad[:10])
report(scan(d, lambda p: "Law body pp.2-29" if 2 <= p <= 29 else "Law index pp.30-31" if p in (30, 31) else "Law key rules p.32" if p == 32 else None))
if len(sys.argv) > 3:
    report(scan(json.load(open(sys.argv[3])), lambda p: "Learning to Play booklet"))
