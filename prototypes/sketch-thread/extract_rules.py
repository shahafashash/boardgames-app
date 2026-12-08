"""PROTOTYPE, throwaway. Cuts a handful of Slay the Spire Rules out of the local
Rulebook PDF into src/rules.local.json (gitignored: the Rulebook is copyrighted
and this repo is public). Stand-in for the real Docling import.

Run: python3 -m venv .venv && .venv/bin/pip install pymupdf && .venv/bin/python extract_rules.py
"""
import json
import pathlib
import re

import pymupdf

HERE = pathlib.Path(__file__).parent
PDF = HERE.parent.parent / "Slay_the_Spire_-_Rulebook_v2.30_Reprint_Web.pdf"

# (id, heading path, page, start marker, end marker or None for end of page)
RULES = [
    ("R1", "Combat Round > Player Turn > Start of Turn", 12, "Combat Round - Player Turn", "•\t Play"),
    ("R2", "Combat Round > Player Turn > Play", 12, "•\t Play", "•\t End of Turn"),
    ("R3", "Combat Round > Player Turn > End of Turn", 12, "•\t End of Turn", None),
    ("R4", "Combat Round > Enemy Turn", 13, "Enemy Turn\nThe Enemy Turn", "Combat ends immediately"),
    ("R5", "Combat Round > Enemy Action Types", 13, "Enemy Action Types", "The Dead"),
    ("R6", "Combat Round > End of Combat", 13, "Combat ends immediately", None),
    ("R7", "Combat Setup > Rows, Summons, Encounters", 10, "Combat Setup", "Encounter Setup"),
    ("R8", "Combat Setup > Elites and Bosses", 11, "Elites ", "Elite with Summons"),
    ("R9", "Your Play Area", 6, "Your Play Area", "HP\nDraw Pile"),
    ("R10", "Your Deck > Card anatomy and Card Types", 7, "Energy Cost", "Your Deck"),
    ("R11", "The Map", 9, "The Map", "Event\nDraw"),
    ("R12", "The Map > Campfire, Treasure, Merchant", 9, "Campfire", None),
    ("R13", "Setup", 4, "1. Pick a Character", "Setup for Acts II"),
]


def main():
    doc = pymupdf.open(PDF)
    out = []
    for rid, path, page, start, end in RULES:
        text = doc[page - 1].get_text()
        i = text.index(start)
        j = text.index(end, i + len(start)) if end else len(text)
        body = re.sub(r"[ \t]+", " ", text[i:j]).strip()
        out.append({"id": rid, "heading": path, "page": page, "text": body})
    (HERE / "src" / "rules.local.json").write_text(json.dumps(out, indent=2))
    for r in out:
        print(r["id"], r["page"], len(r["text"]), r["heading"])


if __name__ == "__main__":
    main()
