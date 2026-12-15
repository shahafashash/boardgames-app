"use client";
// PROTOTYPE — Adding option 3 · Rulebook first, with the Bindery (#79). Throwaway.
// "Add" asks one thing: do you have the Rulebook? Give the PDF (or several) and the app finds the Game in the list
// from it, or finds nothing and asks for the details. No PDF? Search the list instead. A Game from the list is a
// card to confirm, not a form: "Looks right? Add it", with "Change details" for the rare fix. Expansions are chips
// to tap. Every Rulebook being read, waiting, or needing an outline check lives in one place, the Bindery, opened
// from a chip at the top of the Library: so imports never hold anyone up.
import { useState } from "react";
import { motion } from "motion/react";
import { FileUp, Search, Check, Pencil, BookOpen } from "lucide-react";
import { Shell } from "../navigation/Option3Ribbon";
import { Sheet, PrimaryButton, Chip } from "../navigation/kit";
import { searchSlay, searchCryptid, type ListGame } from "./list";
import { f, SearchBox, ListRow, NotListed, DetailsFields, ExpansionChanges, DocRow, rootDocs, ErrataNote, ImportProgress, OutlineReview, rootExpansions, rootOwned, listLine } from "./kit";

export const name3 = "Rulebook first";

function BinderyChip({ n = 2 }: { n?: number }) {
  return (
    <a className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--gold)]/60 px-4 ${f.sc} text-[15px] text-[var(--gold)]`}>
      <motion.span animate={{ opacity: [0.35, 1, 0.35] }} transition={{ repeat: Infinity, duration: 1.4 }} className="h-2 w-2 rounded-full bg-[var(--gold)]" />
      Bindery · {n} Rulebooks
    </a>
  );
}

function Start() {
  return (
    <Shell tab="library" title="Add" back="Library">
      <div className="mb-4"><BinderyChip /></div>
      <h1 className={`${f.sc} text-[30px] font-bold leading-tight`}>Do you have its Rulebook?</h1>
      <p className={`mt-1 ${f.serif} text-[17px] italic text-[var(--muted)]`}>Give the PDF and the app finds the Game for you.</p>
      <label className="mt-5 flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--gold)]/70 px-6 text-center" style={{ background: "var(--bg-2)" }}>
        <input type="file" accept="application/pdf" multiple className="sr-only" />
        <FileUp size={34} className="text-[var(--gold)]" />
        <span className={`${f.sc} text-[20px] font-bold text-[var(--gold)]`}>Choose Rulebook PDFs</span>
        <span className={`${f.sans} text-[14px] text-[var(--muted)]`}>A rulebook, a learn-to-play booklet, errata: several at once is fine.</span>
      </label>
      <div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-[var(--line)]" /><span className={`${f.sc} text-[14px] text-[var(--muted)]`}>or</span><span className="h-px flex-1 bg-[var(--line)]" /></div>
      <button className={`flex h-12 w-full items-center justify-center gap-2 rounded-md border border-[var(--line)] ${f.sc} text-[17px]`}><Search size={18} /> Find it in the game list</button>
      <p className={`mt-2 text-center ${f.sans} text-[13px] text-[var(--muted)]`}>No Rulebook yet? Add the Game now and its Rulebook later.</p>
    </Shell>
  );
}

function Find({ q0 }: { q0: string }) {
  const [q, setQ] = useState(q0);
  const rows = q.toLowerCase().includes("cryptid") ? searchCryptid.filter((x) => x.name.toLowerCase().includes(q.toLowerCase().trim())) : q.trim().length > 1 ? searchSlay : [];
  return (
    <Shell tab="library" title="Find it in the list" back="Add">
      <SearchBox big value={q} onChange={setQ} placeholder="Name of the Game" />
      <div className="mt-3">{rows.map((x) => <ListRow key={x.id} g={x} />)}{q.trim().length > 1 && rows.length === 0 && <NotListed q={q} />}</div>
    </Shell>
  );
}

/* A list Game as a card to confirm. */
function Confirm({ g, edit }: { g: ListGame; edit?: boolean }) {
  const [picked, setPicked] = useState(new Set<string>());
  return (
    <Shell tab="library" title="Add a Game" back="Find it">
      <div className="rounded-sm p-5 grain shadow-[0_14px_40px_rgba(0,0,0,.45)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>From the game list</div>
        <div className={`mt-1 ${f.sc} text-[30px] font-bold leading-none text-[var(--blood)]`}>{g.name}</div>
        <p className={`mt-2 ${f.serif} text-[18px]`}>{listLine(g)}{g.best ? ` · best with ${g.best}` : ""}</p>
        <p className={`mt-1 ${f.sans} text-[14px] text-[var(--page-muted)]`}>Modes: {[g.coop && "Co-op", g.solo && "Solo"].filter(Boolean).join(", ") || "not marked in the list (tick Competitive)"}</p>
        {!edit && <button className={`mt-3 flex min-h-11 items-center gap-1.5 ${f.sc} text-[15px] text-[var(--blood)]`}><Pencil size={15} /> Change details</button>}
      </div>
      {edit && <div className="mt-5"><DetailsFields g={g} /></div>}
      <div className={`mt-6 ${f.sc} text-[18px] font-bold text-[var(--gold)]`}>Which Expansions do we have?</div>
      <p className={`${f.sans} text-[13px] text-[var(--muted)]`}>Tap the ones on the shelf.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {g.exps.map((x) => <Chip key={x} on={picked.has(x)} onClick={() => { const n = new Set(picked); if (n.has(x)) n.delete(x); else n.add(x); setPicked(n); }}>{x.replace(/^Here [Tt]o Slay: /, "")}</Chip>)}
        <Chip>+ Type one</Chip>
      </div>
      <div className="mt-7 space-y-2">
        <PrimaryButton className="w-full"><Check size={18} /> Looks right, add it</PrimaryButton>
        <p className={`text-center ${f.sans} text-[13px] text-[var(--muted)]`}>Its Rulebook can follow: Add → Choose Rulebook PDFs.</p>
      </div>
    </Shell>
  );
}

function FromBook() {
  return (
    <Shell tab="library" title="Add a Game" back="Add">
      <DocRow d={{ name: "rulebook.pdf", file: "rulebook.pdf", kind: "Rulebook", state: "importing" }} />
      <div className="mt-4 rounded-lg border border-dashed border-[var(--line)] p-4">
        <p className={`${f.serif} text-[18px] leading-snug`}>This Rulebook&apos;s title, <i>Twisted Cryptids</i>, isn&apos;t in the game list.</p>
        <p className={`mt-1 ${f.sans} text-[14px] text-[var(--muted)]`}>Type its details while it&apos;s read. Only the name and player count are required.</p>
      </div>
      <div className="mt-5"><DetailsFields name="Twisted Cryptids" /></div>
      <div className="mt-6"><PrimaryButton className="w-full"><Check size={18} /> Add to the Library</PrimaryButton></div>
    </Shell>
  );
}

/* The Bindery: every Rulebook being read, waiting, or needing a check, across the Library. */
function Bindery({ review }: { review?: boolean }) {
  return (
    <Shell tab="library" title="Bindery" back="Library">
      <h1 className={`hidden lg:block ${f.sc} text-[34px] font-bold`}>The Bindery</h1>
      <p className={`${f.serif} text-[17px] italic text-[var(--muted)]`}>Rulebooks being read into Rules. One at a time, and never while a Question is being answered.</p>
      <div className={`mt-5 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Reading now · Root</div>
      <div className="mt-1.5"><ImportProgress /></div>
      <div className={`mt-6 ${f.sc} text-[13px] tracking-[.14em] text-[var(--blood)]`}>Needs a look · Root</div>
      {review ? (
        <div className="mt-1.5 rounded-lg border border-[var(--line)] p-4" style={{ background: "var(--bg-2)" }}>
          <div className={`mb-2 ${f.serif} text-[18px] font-bold`}>Learning to Play</div>
          <OutlineReview />
          <div className="mt-4 flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[16px]`}>Accept the guess</button><PrimaryButton className="flex-1">Save</PrimaryButton></div>
        </div>
      ) : (
        <div className="mt-1.5 space-y-2">
          <DocRow d={rootDocs[0]} />
          <button className={`flex h-11 items-center gap-2 rounded-md border border-[var(--blood)] px-4 ${f.sc} text-[15px] font-bold text-[var(--blood)]`}><BookOpen size={16} /> Check its outline</button>
        </div>
      )}
      <div className="mt-6"><ErrataNote /></div>
    </Shell>
  );
}

export function Option3({ screen }: { screen: string }) {
  const hts = searchSlay[0];
  switch (screen) {
    case "start": return <Start />;
    case "search": return <Find q0="slay" />;
    case "details": return <Confirm g={hts} />;
    case "expansions": return <Confirm g={hts} />;
    case "unlisted": return <FromBook />;
    case "expchange": return (
      <>
        <Start />
        <Sheet title="Add an Expansion" sub="Root is in the Library: tap the Expansion you got." footer={<PrimaryButton className="w-full"><Check size={18} /> Add The Clockwork Expansion</PrimaryButton>}>
          <div className="flex flex-wrap gap-2">{rootExpansions.slice(5, 13).map((x) => <Chip key={x} on={x === "Root: The Clockwork Expansion" || rootOwned.includes(x)}>{x.replace(/^Root: (The )?/, "")}{rootOwned.includes(x) ? " ✓" : ""}</Chip>)}</div>
          <div className={`mt-5 mb-2 ${f.sc} text-[16px] font-bold text-[var(--gold)]`}>What it changes</div>
          <ExpansionChanges />
        </Sheet>
      </>
    );
    case "rulebook": return (
      <Shell tab="library" title="Add" back="Library">
        <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>2 PDFs chosen</div>
        <div className="mt-2 space-y-2">{rootDocs.map((d) => <DocRow key={d.name} d={{ ...d, state: "new" }} />)}</div>
        <div className="mt-4 rounded-sm p-4 grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
          <div className={`${f.sc} text-[13px] tracking-[.14em] text-[var(--page-muted)]`}>Both are for</div>
          <div className={`${f.sc} text-[26px] font-bold text-[var(--blood)]`}>Root</div>
          <p className={`${f.sans} text-[14px] text-[var(--page-muted)]`}>Already in the Library · 2018 · 2–4 players. The Rules join Root&apos;s.</p>
        </div>
        <div className="mt-5"><PrimaryButton className="w-full">Send to the Bindery</PrimaryButton></div>
      </Shell>
    );
    case "import": return <Bindery />;
    case "review": return <Bindery review />;
  }
  return null;
}
