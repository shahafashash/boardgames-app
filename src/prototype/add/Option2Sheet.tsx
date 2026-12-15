"use client";
// PROTOTYPE — Adding option 2 · Record sheet (#79). Throwaway.
// "Add a Game" opens one page inside the Library, shaped like the Game's stat block: a search field on top fills
// the whole record at once, and Expansions and Rulebook are sections further down the same page. One "Add to the
// Library" at the bottom. The Rulebook keeps reading after you save: its progress, and "outline needs a look",
// show in the Game's own Rules section. An Expansion for a Game already in the Library is added from that Game's
// page, in a sheet.
import { useEffect, useState } from "react";
import { BookOpen, Check } from "lucide-react";
import { Shell } from "../navigation/Option3Ribbon";
import { GameScreen } from "../navigation/Option4Mix";
import { Sheet, PrimaryButton, TaperRule } from "../navigation/kit";
import { searchSlay, searchCryptid, type ListGame } from "./list";
import { f, SearchBox, ListRow, NotListed, DetailsFields, ExpansionPicker, ExpansionChanges, DocRow, rootDocs, AddDocButton, ErrataNote, ImportProgress, OutlineReview, rootExpansions, rootOwned, FromList } from "./kit";

export const name2 = "Record sheet";

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={title.toLowerCase()} className="mt-7 scroll-mt-[calc(env(safe-area-inset-top)+70px)]">
      <div className="mb-2 flex items-baseline justify-between"><h2 className={`${f.sc} text-[20px] font-bold tracking-wide text-[var(--gold)]`}>{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

function Record({ q0 = "", g, unlisted, focus }: { q0?: string; g?: ListGame; unlisted?: boolean; focus?: string }) {
  const [q, setQ] = useState(q0);
  useEffect(() => { if (focus) document.getElementById(focus)?.scrollIntoView({ block: "start" }); }, [focus]);
  const rows = q.toLowerCase().includes("cryptid") ? searchCryptid.filter((x) => x.name.toLowerCase().includes(q.toLowerCase().trim())) : q.trim().length > 1 && !g ? searchSlay : [];
  const filled = g || unlisted;
  return (
    <Shell tab="library" title="Add a Game" back="Library">
      <h1 className={`hidden lg:block ${f.sc} text-[36px] font-bold`}>Add a Game</h1>
      {!filled && (
        <>
          <SearchBox big value={q} onChange={setQ} placeholder="Find it in the game list" />
          <div className="mt-3">
            {rows.map((x) => <ListRow key={x.id} g={x} />)}
            {q.trim().length > 1 && rows.length === 0 && <NotListed q={q} />}
          </div>
        </>
      )}
      {filled && (
        <div className="flex items-center justify-between rounded-md border border-[var(--line)] px-3 py-2" style={{ background: "var(--bg-2)" }}>
          <span className={`${f.sans} text-[14px]`}>{g ? <>From the list: <b>{g.name}</b> ({g.year})</> : <>Not in the list: typed by hand</>}</span>
          <button className={`min-h-11 px-2 ${f.sc} text-[14px] text-[var(--gold)]`}>Change</button>
        </div>
      )}
      <div className={filled ? "" : "pointer-events-none opacity-35"} aria-hidden={!filled}>
        <Section title="Details" aside={g ? <FromList /> : undefined}>
          <div className="rounded-sm p-4 grain shadow-[0_10px_30px_rgba(0,0,0,.35)]" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
            <div className={`${f.sc} text-[24px] font-bold leading-none text-[var(--blood)]`}>{g?.name ?? (unlisted ? "Twisted Cryptids" : "—")}</div>
            <TaperRule />
            <DetailsFields g={g} name={unlisted ? "Twisted Cryptids" : undefined} tone="page" />
          </div>
        </Section>
        <Section title="Expansions" aside={<span className={`${f.sans} text-[13px] text-[var(--muted)]`}>{g ? `${g.exps.length} in the list` : "type them in"}</span>}>
          {g ? <ExpansionPicker names={g.exps.slice(0, 6)} /> : <ExpansionPicker names={[]} />}
          {g && <p className={`mt-1 ${f.sans} text-[13px] text-[var(--muted)]`}>Showing 6 of {g.exps.length}. <button className="text-[var(--gold)] underline underline-offset-2">Show all</button></p>}
        </Section>
        <Section title="Rulebook">
          {unlisted ? <DocRow d={{ name: "Rulebook", file: "rulebook.pdf", kind: "Rulebook", state: "new" }} /> : <AddDocButton label="Add its Rulebook (PDF)" />}
          <p className={`mt-2 ${f.sans} text-[13px] leading-snug text-[var(--muted)]`}>{g ? "Optional now; the Game shows “No Rulebook yet” until one is added." : "Required for a Game that isn't in the list."} Reading takes 1–2 minutes and goes on after you save.</p>
        </Section>
        <div className="mt-8"><PrimaryButton className="w-full"><Check size={18} /> Add to the Library</PrimaryButton></div>
      </div>
    </Shell>
  );
}

/* Root's Rules section while the Law is being read and Learning to Play waits for its outline check. */
function RootRules({ done, docsFirst }: { done?: boolean; docsFirst?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 ${docsFirst ? "[&>*:last-child]:order-first" : ""}`}>
      <ImportProgress done={done} />
      <div className="rounded-lg border border-[var(--blood)]/50 p-4" style={{ background: "var(--bg-2)" }}>
        <div className={`${f.serif} text-[18px] font-bold`}>Learning to Play</div>
        <p className={`mt-1 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>Read: 64 headings. Its outline is a guess, because the booklet has no numbers. Searching and asking already work.</p>
        <button className={`mt-3 flex h-11 items-center gap-2 rounded-md border border-[var(--blood)] px-4 ${f.sc} text-[15px] font-bold text-[var(--blood)]`}><BookOpen size={16} /> Check the outline</button>
      </div>
      <div className="pt-2"><div className={`mb-2 ${f.sc} text-[13px] tracking-[.14em] text-[var(--muted)]`}>Documents</div>
        <div className="space-y-2">{rootDocs.map((d) => <DocRow key={d.name} d={d} />)}</div>
        <div className="mt-2"><AddDocButton label="Add a PDF (errata, FAQ…)" /></div>
        <div className="mt-2"><ErrataNote /></div>
      </div>
    </div>
  );
}

export function Option2({ screen }: { screen: string }) {
  switch (screen) {
    case "start": return <Record />;
    case "search": return <Record q0="slay" />;
    case "details": return <Record g={searchSlay[0]} />;
    case "expansions": return <Record g={searchSlay[0]} focus="expansions" />;
    case "unlisted": return <Record unlisted />;
    case "expchange": return (
      <>
        <GameScreen seg0="about" />
        <Sheet title="Add an Expansion to Root" sub="From the list's 15 names, or typed in" footer={<PrimaryButton className="w-full"><Check size={18} /> Add The Clockwork Expansion</PrimaryButton>}>
          <ExpansionPicker names={rootExpansions.slice(5, 9)} owned={rootOwned} fresh={["Root: The Clockwork Expansion"]} />
          <div className={`mt-5 mb-2 ${f.sc} text-[16px] font-bold text-[var(--gold)]`}>What The Clockwork Expansion changes</div>
          <ExpansionChanges />
        </Sheet>
      </>
    );
    case "rulebook": return <GameScreen seg0="rules" rules={<RootRules docsFirst />} />;
    case "import": return <GameScreen seg0="rules" rules={<RootRules />} />;
    case "review": return (
      <Shell tab="library" title="Check the outline" back="Root">
        <h1 className={`${f.sc} text-[26px] font-bold`}>Learning to Play</h1>
        <div className="mt-3"><OutlineReview /></div>
        <div className="mt-6 flex gap-3"><button className={`h-12 flex-1 rounded-md border border-[var(--line)] ${f.sc} text-[16px]`}>Accept the guess</button><PrimaryButton className="flex-1">Save</PrimaryButton></div>
      </Shell>
    );
  }
  return null;
}
