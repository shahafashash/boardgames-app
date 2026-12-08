"""Compare Docling's JSON for the Law of Root against the text-layer ground truth (truth.py), then build
clause-numbered Rules and report statistics only. No rulebook text is printed except clause ids and, with
--show, a few words of a mismatching line.
Usage: clauses.py DOC.docling.json TRUTH.json [--show] [--text-only (ignore list-item markers)]"""
import sys, re, json, collections, statistics
import tiktoken
enc = tiktoken.get_encoding("cl100k_base"); ntok = lambda s: len(enc.encode(s))
d, truth = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])); show = "--show" in sys.argv; USE_MARKER = "--text-only" not in sys.argv
T = {o["id"]: o for o in truth}; torder = {o["id"]: k for k, o in enumerate(truth)}

def resolve(ref):
    _, kind, idx = ref["$ref"].split("/"); return d[kind][int(idx)]
order = []
def flat(ref):                      # body order, including text Docling nests under pictures/groups
    n = resolve(ref); order.append(n)
    for c in n.get("children", []): flat(c)
for c in d["body"]["children"]: flat(c)
items = [n for n in order if n.get("label") not in ("picture", "group", None) or n.get("text")]
print("labels:", collections.Counter(n.get("label") for n in order))

P = r"(?:\d+|[A-Z])"
abs_re = re.compile(rf"^\s*({P}\.(?=\s)|{P}(?:\.\d+){{1,2}})\.?\s+(\S.*)$", re.S)  # "9.", "9.2", "9.2.9", "G.4"
rel_re = re.compile(r"^\s*([IVX]+|[a-z])\s+(\S.*)$", re.S)           # "II Agitate", "b The Vagabond"
norm = lambda s: re.sub(r"\W+", " ", s).lower().split()

found, last_clause, last_roman = [], None, None
for k, n in enumerate(items):
    # Docling moves a list item's leading number into "marker" and strips it from "text"
    txt = (n.get("text", "") or ""); txt = f"{n['marker']} {txt}" if n.get("marker") and USE_MARKER else txt
    page = n["prov"][0]["page_no"] if n.get("prov") else None
    if page == 1: continue                  # contents page
    m = abs_re.match(txt); cid = None
    if m and (m.group(1).rstrip(".") in T):
        cid = m.group(1).rstrip(".")
        if T[cid]["kind"] == "clause": last_clause, last_roman = cid, None
    elif (m := rel_re.match(txt)) and last_clause:
        tok = m.group(1)
        if re.fullmatch(r"[IVX]+", tok): cid = last_roman = f"{last_clause}.{tok}"
        elif last_roman: cid = f"{last_roman}.{tok}"
        if cid not in T: cid = None
    if not cid and n.get("label") == "section_header":    # unnumbered heading: front/back matter
        found.append({"id": f"~{txt[:24]}", "k": k, "page": page, "label": "section_header", "lead_ok": True,
                      "bare": False, "unnumbered": True}); continue
    if cid:
        where = "marker" if n.get("marker") and n["marker"].strip() else "text"
        lead_ok = norm(m.group(2))[:3] == norm(T[cid]["lead"])[:3]
        found.append({"id": cid, "k": k, "page": page, "label": n.get("label"), "lead_ok": lead_ok,
                      "bare": len(norm(m.group(2))) == 0, "where": where})
unnum = [f for f in found if f.get("unnumbered")]; found = [f for f in found if not f.get("unnumbered")]
print("unnumbered section headers (page):", [(f["id"][1:], f["page"]) for f in unnum])
got = {}
for f in found: got.setdefault(f["id"], f)
print("where the number sits:", dict(collections.Counter((T[f["id"]]["kind"], f["where"]) for f in got.values())))
missing = [i for i in T if i not in got]
print(f"truth ids={len(T)} found as item starts={len(got)} ({100*len(got)/len(T):.1f}%) duplicates={len(found)-len(got)}")
for kind in ("section", "heading", "clause", "subclause", "subsubclause"):
    ids = [i for i in T if T[i]["kind"] == kind]; g = [i for i in ids if i in got]
    print(f"  {kind:13s} {len(g)}/{len(ids)}  wrong page={sum(got[i]['page']!=T[i]['page'] for i in g)}"
          f"  lead mismatch={sum(not got[i]['lead_ok'] for i in g)}  labels={dict(collections.Counter(got[i]['label'] for i in g))}")
print("missing ids:", missing[:40], "..." if len(missing) > 40 else "")
# ids glued inside another item (two clauses in one Docling item)
glued = collections.Counter()
for n in items:
    if n.get("prov") and n["prov"][0]["page_no"] in (1, 31): continue   # contents and index pages
    for m in re.finditer(rf"(?<=[.!?)”]\s)({P}\.\d+\.\d+)\s+[A-Z][a-z]+", n.get("text", "") or ""):
        if m.group(1) in T: glued[m.group(1)] += 1
print("ids found glued mid-item:", len(glued), list(glued)[:15])
# order: does Docling's body order follow clause order?
seq = [torder[f["id"]] for f in sorted(got.values(), key=lambda f: f["k"])]
inv = sum(1 for a, b in zip(seq, seq[1:]) if b < a)
print(f"order breaks (an id followed by an earlier id) = {inv} of {len(seq)-1} steps")
if show:
    for i in [i for i in got if not got[i]["lead_ok"]][:15]: print("  lead mismatch", i, "p", got[i]["page"])
    for i in [i for i in got if got[i]["page"] != T[i]["page"]][:15]: print("  page", i, got[i]["page"], "vs", T[i]["page"])

# ---- Rules: cut Docling's item stream at every recognised id, in truth order.
bounds = sorted(list(got.values()) + unnum, key=lambda f: f["k"])
units = []
for a, b in zip(bounds, bounds[1:] + [None]):
    end = b["k"] if b else len(items)
    seg = items[a["k"]:end]
    cell = lambda n: " ".join(c.get("text", "") for c in n.get("data", {}).get("table_cells", []))
    text = "\n".join((cell(n) if n.get("label") == "table" else (n.get("text") or ""))
                     for n in seg if n.get("label") not in ("page_header", "page_footer"))
    tables = [n["prov"][0]["page_no"] for n in seg if n.get("label") == "table"]
    if tables: print(f"  tables inside {a['id']}: pages {tables}")
    pages = {n["prov"][0]["page_no"] for n in seg if n.get("prov")}
    units.append({"id": a["id"], "kind": "unnumbered" if a.get("unnumbered") else T[a["id"]]["kind"],
                  "tok": ntok(text), "pages": pages, "words": collections.Counter(norm(text)), "text": text})
print("unnumbered units (title, tokens, pages):", [(u["id"][1:], u["tok"], sorted(u["pages"])) for u in units if u["kind"] == "unnumbered"])
units = [u for u in units if u["kind"] != "unnumbered"]
# Is each id's text the right text? Word-multiset overlap between Docling's unit and the text layer's body for that id.
rec, prec, bad = [], [], []
for u in units:
    body = re.sub(r"(\w)-\s+(\w)", r"\1\2", T[u["id"]].get("body", ""))     # undo line-end hyphenation
    body = re.sub(rf"^\s*\S+", "", body)                                    # drop the number itself
    tw = collections.Counter(norm(body)); dw = u["words"] - collections.Counter(norm(u["id"]))
    if not tw: continue
    inter = sum((tw & dw).values()); r, p_ = inter / sum(tw.values()), inter / max(1, sum(dw.values()))
    rec.append(r); prec.append(p_)
    if r < 0.9 or p_ < 0.9: bad.append((u["id"], round(r, 2), round(p_, 2)))
print(f"text agreement per id: median recall={statistics.median(rec):.3f} median precision={statistics.median(prec):.3f}; "
      f"ids below 0.9 on either: {len(bad)} of {len(rec)}")
print("   worst:", sorted(bad, key=lambda b: min(b[1], b[2]))[:12])
# Letters-only comparison, which ignores line-break hyphenation and spacing (both sides drop the id itself)
import difflib
letters = lambda s: re.sub(r"[^a-z]", "", s.lower())
sims = []
for u in units:
    b = re.sub(r"^\s*\S+", "", T[u["id"]].get("body", "")); dt = re.sub(rf"^\s*{re.escape(u['id'])}", "", u["text"].lstrip())
    if letters(b): sims.append((difflib.SequenceMatcher(None, letters(b), letters(dt), autojunk=False).ratio(), u["id"]))
sims.sort()
print(f"letters-only similarity: median={statistics.median(s for s,_ in sims):.3f}; >=0.98: {sum(s>=0.98 for s,_ in sims)}"
      f"; 0.90-0.98: {sum(0.9<=s<0.98 for s,_ in sims)}; <0.90: {sum(s<0.9 for s,_ in sims)} of {len(sims)}")
print("   lowest:", [(i, round(s, 2)) for s, i in sims[:15]])
def stats(name, toks):
    q = statistics.quantiles(toks, n=10)
    print(f"{name}: n={len(toks)} median={statistics.median(toks):.0f} p90={q[-1]:.0f} max={max(toks)} total={sum(toks)}")
stats("A. one Rule per numbered id (every level)", [u["tok"] for u in units])
# B: fold subclauses (I, II, a, b) into their clause; sections/headings keep only their own intro text
B = collections.OrderedDict()
for u in units:
    key = u["id"] if u["kind"] in ("section", "heading", "clause") else re.match(rf"{P}\.\d+\.\d+", u["id"]).group(0)
    B.setdefault(key, {"tok": 0, "pages": set(), "kind": T[key]["kind"]})
    B[key]["tok"] += u["tok"]; B[key]["pages"] |= u["pages"]
leaf = [v["tok"] for k, v in B.items() if v["kind"] == "clause"]
stats("B. one Rule per N.N.N clause (subclauses folded in)", leaf)
intro = [(k, v["tok"]) for k, v in B.items() if v["kind"] != "clause"]
print(f"   section/heading intros: {len(intro)}; with >=20 tokens of own text: {sum(t>=20 for _,t in intro)}"
      f"; largest: {sorted(intro, key=lambda x:-x[1])[:5]}")
big = sorted(((k, v['tok']) for k, v in B.items() if v['kind']=='clause'), key=lambda x: -x[1])[:6]
print("   largest clauses:", big, " multi-page clauses:", sum(len(v['pages'])>1 for v in B.values() if v['kind']=='clause'))
