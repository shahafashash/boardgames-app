"""Convert Rulebook PDFs with pymupdf4llm (per-page chunks). Usage: run_pymupdf4llm.py [--force-ocr] OUT_DIR PDF [PDF...]
Writes <stem>.p4l.md (pages separated by '<!-- page N -->') and <stem>.p4l.json into OUT_DIR."""
import sys, time, json
from pathlib import Path
import pymupdf4llm

args = sys.argv[1:]
force = "--force-ocr" in args
args = [a for a in args if a != "--force-ocr"]
out = Path(args[0]); out.mkdir(parents=True, exist_ok=True)
kw = {"force_ocr": True} if force else {}
for p in args[1:]:
    p = Path(p); stem = p.stem.replace(" ", "_")
    t = time.time()
    chunks = pymupdf4llm.to_markdown(str(p), page_chunks=True, **kw)
    dt = time.time() - t
    md = "".join(f"\n<!-- page {c['metadata']['page_number'] if 'page_number' in c['metadata'] else c['metadata'].get('page')} -->\n{c['text']}" for c in chunks)
    (out / f"{stem}.p4l.md").write_text(md)
    (out / f"{stem}.p4l.json").write_text(json.dumps([{"metadata": {k: v for k, v in c["metadata"].items() if isinstance(v, (int, str, float))}, "text": c["text"]} for c in chunks]))
    print(f"{p.name}: {dt:.1f}s chunks={len(chunks)}", flush=True)
