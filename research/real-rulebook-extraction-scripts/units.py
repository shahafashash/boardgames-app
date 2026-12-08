"""Build candidate Rule units from extraction output and print statistics only (no rulebook text
except heading titles, truncated). Usage:
  units.py docling DOC.json [--skip-picture-text]  # units = smallest heading-scoped section from Docling items
  units.py p4l     DOC.p4l.json    # units = text between Markdown headings from pymupdf4llm
  add --normalize to fold body-less headings forward and attach examples to the preceding unit
  add --headings to list each unit's level, pages, token count and (truncated) heading
Token counts use tiktoken cl100k_base as a proxy tokenizer."""
import sys, json, re, statistics
try:
    import tiktoken; enc = tiktoken.get_encoding("cl100k_base"); ntok = lambda s: len(enc.encode(s))
except Exception:
    ntok = lambda s: len(s) // 4

mode, path = sys.argv[1], sys.argv[2]
show = "--headings" in sys.argv
units = []  # dicts: title, level, pages(set), text

def new(title, level, page):
    units.append({"title": title, "level": level, "pages": {page} if page else set(), "text": ""})

if mode == "docling":
    d = json.load(open(path))
    new("(before first heading)", 0, None)
    labels = {}
    def resolve(ref):
        _, kind, idx = ref["$ref"].split("/")
        return d[kind][int(idx)]
    # simple flatten in body order
    order = []
    keep_pic = "--skip-picture-text" not in sys.argv  # Docling nests some real text (even headings) under pictures
    def flat(ref):
        node = resolve(ref); order.append(node)
        if node.get("label") == "picture" and not keep_pic: return
        for c in node.get("children", []): flat(c)
    for c in d["body"]["children"]: flat(c)
    for n in order:
        lab = n.get("label")
        labels[lab] = labels.get(lab, 0) + 1
        page = n["prov"][0]["page_no"] if n.get("prov") else None
        if lab in ("section_header", "title"):
            new(n.get("text", ""), n.get("level", 0) if lab == "section_header" else 0, page)
            continue
        if lab == "table":
            cells = n.get("data", {}).get("table_cells", [])
            txt = " | ".join(c.get("text", "") for c in cells)
        else:
            txt = n.get("text", "") or ""
        if page: units[-1]["pages"].add(page)
        units[-1]["text"] += txt + "\n"
    print("labels:", labels)
else:
    chunks = json.load(open(path))
    new("(before first heading)", 0, None)
    for c in chunks:
        page = c["metadata"].get("page_number") or c["metadata"].get("page")
        for line in c["text"].splitlines():
            m = re.match(r"^(#{1,6}) (.*)", line)
            if m:
                new(m.group(2).strip(), len(m.group(1)), page)
            else:
                if line.strip() and page: units[-1]["pages"].add(page)
                units[-1]["text"] += line + "\n"

units = [u for u in units if u["text"].strip() or u["title"] != "(before first heading)"]

if "--normalize" in sys.argv:
    # 1. a heading with (almost) no body is folded into the next unit as a heading-path prefix
    merged, carry = [], None
    for u in units:
        if carry:
            u = {**u, "title": carry["title"] + " > " + u["title"], "pages": carry["pages"] | u["pages"],
                 "text": carry["text"] + u["text"]}
            carry = None
        if ntok(u["text"]) < 20:
            carry = u
        else:
            merged.append(u)
    if carry: merged.append(carry)
    # 2. worked examples and designer's notes attach to the preceding unit (marked as examples)
    units = []
    for u in merged:
        if units and re.search(r"example|designer.s note", u["title"], re.I):
            units[-1]["text"] += "[example] " + u["text"]; units[-1]["pages"] |= u["pages"]
        else:
            units.append(u)

toks = [ntok(u["text"]) for u in units]
q = statistics.quantiles(toks, n=10) if len(toks) > 2 else toks
print(f"units={len(units)} tokens: min={min(toks)} p10={q[0]:.0f} median={statistics.median(toks):.0f} "
      f"p90={q[-1]:.0f} max={max(toks)} total={sum(toks)}")
print(f"empty (<10 tok)={sum(t<10 for t in toks)}  >400 tok={sum(t>400 for t in toks)}  >800 tok={sum(t>800 for t in toks)} "
      f"multi-page={sum(len(u['pages'])>1 for u in units)}")
if show:
    for u, t in zip(units, toks):
        print(f"  L{u['level']} p{sorted(u['pages'])} {t:5d}t  {u['title'][:60]}")
