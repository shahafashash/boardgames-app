"""Convert Rulebook PDFs with Docling. Usage: run_docling.py OUT_DIR PDF [PDF...]
Writes <stem>.docling.md and <stem>.docling.json into OUT_DIR, prints timings."""
import sys, time, json
from pathlib import Path
from docling.document_converter import DocumentConverter

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
t0 = time.time()
conv = DocumentConverter()
print(f"init {time.time()-t0:.1f}s", flush=True)
for p in sys.argv[2:]:
    p = Path(p); stem = p.stem.replace(" ", "_")
    t = time.time()
    res = conv.convert(str(p))
    dt = time.time() - t
    doc = res.document
    (out / f"{stem}.docling.md").write_text(doc.export_to_markdown())
    (out / f"{stem}.docling.json").write_text(json.dumps(doc.export_to_dict()))
    print(f"{p.name}: {dt:.1f}s status={res.status} pages={len(doc.pages)}", flush=True)
