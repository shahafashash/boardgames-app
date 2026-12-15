"use client";
// PROTOTYPE — Adding option 1 · Steps (#79). Throwaway.
// "Add a Game" opens a full-screen flow over the tabs, one question per screen, with a progress line:
// Find it → Details → Expansions → Rulebook → Reading. Back and Next sit at the thumb. Not in the list? The first
// step turns into "Start from the Rulebook": the PDF first, then the details by hand. Adding an Expansion to a Game
// already in the Library is a two-step flow of its own. The outline check, when a Rulebook needs one, is a last step.
import { useState } from "react";
import { motion } from "motion/react";
import { X, ChevronLeft } from "lucide-react";
import { bg } from "../navigation/kit";
import { searchSlay, searchCryptid } from "./list";
import { f, SearchBox, ListRow, NotListed, DetailsFields, ExpansionPicker, ExpansionChanges, DocRow, rootDocs, AddDocButton, ErrataNote, ImportProgress, OutlineReview, rootExpansions, rootOwned, FromList } from "./kit";

export const name1 = "Steps";

export function Flow({ title, steps, at, children, next = "Next", back = true, skip }: { title: string; steps: string[]; at: number; children: React.ReactNode; next?: string; back?: boolean; skip?: string }) {
  return (
    <div className="flex min-h-dvh flex-col" style={bg}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3 backdrop-blur" style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}>
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <button aria-label="Close without adding" className="-ml-2 grid h-11 w-11 place-items-center text-[var(--muted)]"><X size={22} /></button>
          <div className={`${f.sc} text-[18px] font-bold tracking-wide`}>{title}</div>
          <span className="w-9" />
        </div>
        <div className="mx-auto mt-2 flex max-w-xl gap-1.5" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at]}`}>
          {steps.map((s, i) => (
            <div key={s} className="min-w-0 flex-1">
              <div className="h-1 overflow-hidden rounded-full bg-[var(--line)]">{i <= at && <motion.div initial={{ width: i === at ? 0 : "100%" }} animate={{ width: "100%" }} transition={{ duration: 0.4 }} className="h-full bg-[var(--gold)]" />}</div>
              <div className={`mt-1 truncate ${f.sans} text-[11px] ${i === at ? "text-[var(--gold)]" : "text-[var(--muted)]"}`}>{s}</div>
            </div>
          ))}
        </div>
      </header>
      <motion.main initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }} className="mx-auto w-full max-w-xl flex-1 px-4 pt-5 pb-32">{children}</motion.main>
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" style={{ background: "var(--bg-2)" }}>
        <div className="mx-auto flex max-w-xl gap-3">
          {back && <button className={`flex h-12 flex-1 items-center justify-center gap-1 rounded-md border border-[var(--line)] ${f.sc} text-[17px]`}><ChevronLeft size={18} /> Back</button>}
          {skip && <button className={`flex h-12 flex-1 items-center justify-center rounded-md border border-[var(--line)] ${f.sc} text-[16px] text-[var(--muted)]`}>{skip}</button>}
          <button className={`h-12 flex-[2] rounded-md bg-[var(--gold)] ${f.sc} text-[18px] font-bold text-[var(--gold-ink)]`}>{next}</button>
        </div>
      </footer>
    </div>
  );
}

const newSteps = ["Find it", "Details", "Expansions", "Rulebook", "Reading"];
const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="mb-4"><h1 className={`${f.sc} text-[28px] font-bold leading-tight`}>{children}</h1>{sub && <p className={`mt-1 ${f.serif} text-[17px] italic text-[var(--muted)]`}>{sub}</p>}</div>
);

function Find({ q0 }: { q0: string }) {
  const [q, setQ] = useState(q0);
  const rows = q.toLowerCase().includes("cryptid") ? searchCryptid.filter((g) => g.name.toLowerCase().includes(q.toLowerCase().trim())) : q.trim().length > 1 ? searchSlay : [];
  return (
    <Flow title="Add a Game" steps={newSteps} at={0} back={false} next={rows.length ? "Next" : "Start from the Rulebook"}>
      <H sub="Search the game list. It's on this laptop, so no internet needed.">Which Game?</H>
      <SearchBox big value={q} onChange={setQ} placeholder="Name of the Game" />
      <div className="mt-4">
        {rows.length > 0 && <ul>{rows.map((g, i) => <li key={g.id}><ListRow g={g} picked={i === 0 && q0 === "slay"} /></li>)}</ul>}
        {q.trim().length > 1 && rows.length === 0 && <NotListed q={q} />}
        {q.trim().length <= 1 && <p className={`${f.sans} text-[14px] text-[var(--muted)]`}>27,780 Games, from BoardGameGeek&apos;s list.</p>}
      </div>
    </Flow>
  );
}

function Unlisted() {
  return (
    <Flow title="Add a Game" steps={["Rulebook", "Details", "Expansions", "Reading"]} at={0} next="Next">
      <H sub="“Twisted Cryptids” isn't in the list, so start from its Rulebook.">Give it the Rulebook</H>
      <AddDocButton label="Choose the Rulebook PDF" />
      <p className={`mt-3 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>The app reads it while you type the details on the next screen. Only the name and player count are required.</p>
      <div className="mt-6"><ErrataNote /></div>
    </Flow>
  );
}

export function Option1({ screen }: { screen: string }) {
  const hts = searchSlay[0];
  switch (screen) {
    case "start": return <Find q0="" />;
    case "search": return <Find q0="slay" />;
    case "details": return (
      <Flow title="Add a Game" steps={newSteps} at={1}>
        <H sub={<>Filled in from the list<FromList /> · change anything</>}>Here to Slay</H>
        <DetailsFields g={hts} />
      </Flow>
    );
    case "expansions": return (
      <Flow title="Add a Game" steps={newSteps} at={2} skip="None">
        <H sub="Tick the ones the group has. You can add more later.">Which Expansions?</H>
        <ExpansionPicker names={hts.exps} />
      </Flow>
    );
    case "unlisted": return <Unlisted />;
    case "expchange": return (
      <Flow title="Add an Expansion to Root" steps={["Which one", "What it changes"]} at={1} next="Add it">
        <H sub="Root: The Clockwork Expansion">What does it change?</H>
        <ExpansionChanges />
        <div className="mt-6 opacity-70"><div className={`mb-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>From the previous step</div><ExpansionPicker names={rootExpansions.slice(5, 8)} owned={rootOwned} fresh={["Root: The Clockwork Expansion"]} /></div>
      </Flow>
    );
    case "rulebook": return (
      <Flow title="Add a Rulebook to Root" steps={["Documents", "Reading", "Check"]} at={0} next="Read them">
        <H sub="One Game can have several: a rulebook, a learn-to-play booklet, errata.">Root&apos;s documents</H>
        <div className="space-y-2">{rootDocs.map((d) => <DocRow key={d.name} d={{ ...d, state: "new" }} />)}</div>
        <div className="mt-3"><AddDocButton label="Add another PDF" /></div>
        <div className="mt-3"><ErrataNote /></div>
      </Flow>
    );
    case "import": return (
      <Flow title="Add a Rulebook to Root" steps={["Documents", "Reading", "Check"]} at={1} next="Done, check later" back={false}>
        <H sub="Turning the pages into Rules you can search and ask about.">Reading the Rulebook</H>
        <ImportProgress />
        <div className="mt-4"><div className={`mb-1 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Next</div><DocRow d={{ ...rootDocs[0], state: "queued" }} /></div>
      </Flow>
    );
    case "review": return (
      <Flow title="Add a Rulebook to Root" steps={["Documents", "Reading", "Check"]} at={2} next="Save the outline" skip="Accept the guess">
        <H sub="Learning to Play · 64 headings">Check the outline</H>
        <OutlineReview />
      </Flow>
    );
  }
  return null;
}
