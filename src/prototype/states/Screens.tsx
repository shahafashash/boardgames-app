"use client";
// PROTOTYPE — "How does the app speak, and what do its empty, waiting and error states show?" (#85). Throwaway.
// One design per state, in Candlelit Tome inside the chosen screens, for approval.
// Every message: what happened, what is still fine, what to do next. The flavour is in the pictures, not the words.
// Questions come from the Host-verified test set (via the Chat prototype); no game facts are invented.
import { useState } from "react";
import { motion } from "motion/react";
import { Plus, ScrollText, Library, RotateCcw, Wifi, Laptop, Check, X, ArrowRight, FileText, KeyRound, Square, LoaderCircle, Feather, BookOpen } from "lucide-react";
import { rootG, byId, members, library, fits } from "../navigation/data";
import { f, bg, Avatar, Wordmark, Chip, Sheet, PrimaryButton, Keypad, AskBar, TextInput, Field, TaperRule, HostNote } from "../navigation/kit";
import { Shell, ChatScreen, Ledger } from "../navigation/Option3Ribbon";
import { GameScreen } from "../navigation/Option4Mix";
import { Flow } from "../add/Option1Steps";
import { FoldedRow, BrokenSeal, Queued } from "../chat/Option1Chronicle";
import { PagePeek, mark } from "../chat/parts";
import { rootChat, asking, found, isDivider, type Exchange } from "../chat/content";
import { Candle, EmptyShelf, BlankPage, ClosedTome } from "./plates";
import { VoicePage } from "./Voice";

const blood = byId("blood-rage");
const sts = byId("slay-the-spire");

/* The one shape every empty place uses: a plate, what's missing, what will be here, one action. */
function Empty({ plate, title, children, action, tight }: { tight?: boolean; plate: React.ReactNode; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`mx-auto flex max-w-md flex-col items-center text-center ${tight ? "py-0 lg:py-8" : "py-6 lg:py-12"}`}>
      {plate}
      <h2 className={`${tight ? "mt-2" : "mt-5"} ${f.sc} text-[27px] font-bold leading-tight tracking-wide [text-wrap:balance]`}>{title}</h2>
      <p className={`mt-2 ${f.serif} text-[18px] leading-snug text-[var(--muted)] [text-wrap:pretty]`}>{children}</p>
      {action && <div className={`${tight ? "mt-4" : "mt-6"} w-full sm:w-auto`}>{action}</div>}
    </motion.div>
  );
}
const Big = ({ children }: { children: React.ReactNode }) => <PrimaryButton className="h-14 w-full sm:min-w-[260px]">{children}</PrimaryButton>;
const H1 = ({ children }: { children: React.ReactNode }) => <h1 className={`hidden lg:block ${f.sc} text-[42px] font-bold leading-none tracking-wide`}>{children}</h1>;

/* ── Sign-in pieces ────────────────────────────────────────────── */
function Dots({ n, bad }: { n: number; bad?: boolean }) {
  return (
    <div className="mt-4 flex justify-center gap-4" aria-label={`${n} of 4 digits`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="grid h-7 w-7 place-items-center rounded-full border-2" style={{ borderColor: i < n ? "var(--seal)" : bad ? "var(--blood)" : "var(--line)", background: i < n ? "var(--seal)" : "transparent" }}>
          {i < n && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className={`${f.serif} text-[13px] font-bold text-[#fbe5cf]`}>§</motion.span>}
        </span>
      ))}
    </div>
  );
}
const signFrame = "flex min-h-dvh flex-col px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+18px)]";

/* ── First start: no Members ───────────────────────────────────── */
function FirstStart() {
  const [step, setStep] = useState<"name" | "pin" | "again" | "done">("name");
  const [pin, setPin] = useState("");
  const press = (k: string) => {
    const p = k === "del" ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    setPin(p);
    if (p.length === 4) setTimeout(() => { setPin(""); setStep(step === "pin" ? "again" : "done"); }, 350);
  };
  if (step === "done") return <NoGames toast="You've joined, Shahaf" />;
  return (
    <div className={signFrame} style={bg}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        {step === "name" ? (
          <form onSubmit={(e) => { e.preventDefault(); setStep("pin"); }}>
            <div className="flex flex-col items-center text-center">
              <Candle size={132} />
              <h1 className={`mt-3 ${f.sc} text-[38px] font-bold leading-none tracking-wide text-[var(--gold)]`}>Game Night</h1>
              <p className={`mt-3 ${f.serif} text-[19px] leading-snug text-[var(--muted)] [text-wrap:balance]`}>Nobody has joined yet. You&apos;re the first.</p>
            </div>
            <div className="mt-7"><Field label="Your name" hint="What your friends call you at the table."><TextInput label="Your name" value="Shahaf" /></Field></div>
            <PrimaryButton className="mt-5 h-14 w-full">Choose a PIN <ArrowRight size={18} /></PrimaryButton>
            <p className={`mt-5 text-center ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>Everyone else joins the same way, on their own phone.</p>
          </form>
        ) : (
          <div className="flex flex-1 flex-col">
            <div className="text-center"><Wordmark size={28} />
              <div className={`mt-8 ${f.serif} text-[21px] italic`}>{step === "pin" ? "Shahaf, choose a 4-digit PIN" : "Type it once more"}</div>
              <div className={`${f.sans} text-[14px] text-[var(--muted)]`}>Step {step === "pin" ? 1 : 2} of 2</div>
              <Dots n={pin.length} />
            </div>
            <div className="mt-auto pt-6 lg:mt-8"><Keypad onKey={press} /></div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Wrong PIN: the dots shake and clear; nothing locks ────────── */
function WrongPin({ tries0 = 1 }: { tries0?: number }) {
  const [tries, setTries] = useState(tries0);
  const [pin, setPin] = useState("");
  const press = (k: string) => {
    const p = k === "del" ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    setPin(p);
    if (p.length === 4) setTimeout(() => { setPin(""); setTries((t) => t + 1); }, 350); // every PIN is wrong in this prototype
  };
  const many = tries >= 3;
  return (
    <div className={signFrame} style={bg}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="text-center"><Wordmark size={28} /></div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {members.map((m) => (
            <button key={m.name} aria-pressed={m.name === "Maya"} className={`flex h-12 items-center gap-2 rounded-full border pl-1.5 pr-4 ${f.serif} text-[18px] ${m.name === "Maya" ? "border-[var(--gold)] bg-[var(--gold)]/15" : "border-[var(--line)]"}`}><Avatar name={m.name} size={36} /> {m.name}</button>
          ))}
          <button className={`flex h-12 items-center gap-1.5 rounded-full border border-dashed border-[var(--line)] px-4 ${f.sc} text-[16px] text-[var(--muted)]`}><Plus size={16} /> New here</button>
        </div>
        <div className="mt-5 text-center">
          <div className={`${f.serif} text-[21px] italic`}>Maya, your PIN</div>
          <motion.div key={tries} initial={{ x: 0 }} animate={{ x: [0, -10, 10, -7, 7, -3, 0] }} transition={{ duration: 0.42 }}><Dots n={pin.length} bad={pin.length === 0} /></motion.div>
          <div role="alert" className={`mt-3 ${f.sans} text-[16px] leading-snug`}>
            <b className="text-[var(--blood)]">That isn&apos;t Maya&apos;s PIN.</b> {many ? "Take your time." : "Try again."}
          </div>
        </div>
        <div className="mt-auto pt-4 lg:mt-8"><Keypad onKey={press} compact /></div>
        {many ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex items-center gap-3 rounded-lg border border-[var(--gold)]/60 p-3" style={{ background: "var(--bg-2)" }}>
            <KeyRound size={22} className="shrink-0 text-[var(--gold)]" />
            <p className={`${f.sans} text-[15px] leading-snug`}><b>Forgotten it?</b> Ask Shahaf to reset it on the laptop. Your Chats stay.</p>
          </motion.div>
        ) : <div className="mt-4 text-center"><HostNote /></div>}
      </div>
    </div>
  );
}

/* ── Sign-in ended after 8 hours ───────────────────────────────── */
function Ended() {
  const [pin, setPin] = useState("");
  const done = pin.length === 4;
  const press = (k: string) => setPin((p) => (k === "del" ? p.slice(0, -1) : p.length < 4 ? p + k : p));
  return (
    <>
      <GameScreen ask={<AskBar text={asking.question} />} />
      {!done && (
        <Sheet title="Still playing, Maya?" sub="Your sign-in ended at 03:48, 8 hours after it started.">
          <div className="text-center">
            <div className={`mx-auto mt-1 flex items-start gap-2 rounded-md border border-dashed border-[var(--line)] px-3 py-2 text-left ${f.sans} text-[14px] leading-snug`}><Check size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" /><span>The Question you were typing is kept: <i className={`${f.serif} text-[16px]`}>&ldquo;{asking.question}&rdquo;</i></span></div>
            <div className={`mt-4 ${f.serif} text-[20px] italic`}>Your PIN to carry on</div>
            <Dots n={pin.length} />
            <div className="mx-auto mt-4 max-w-sm"><Keypad onKey={press} compact /></div>
            <button className={`mt-2 min-h-11 px-3 ${f.sans} text-[15px] text-[var(--gold)] underline underline-offset-2`}>Not Maya? Choose another name</button>
          </div>
        </Sheet>
      )}
    </>
  );
}

/* ── Empty places ──────────────────────────────────────────────── */
function NoGames({ toast }: { toast?: string }) {
  return (
    <Shell tab="library" title="Library" onTable={null} member="Shahaf" until="03:30" toast={toast}>
      <H1>The Library</H1>
      <Empty plate={<EmptyShelf />} title="No Games yet" action={<Big><Plus size={20} /> Add a Game</Big>}>
        Add the Games your group has. Most are in the list already, so it&apos;s a name and a tap.
      </Empty>
    </Shell>
  );
}
function NoGamesPick() {
  return (
    <Shell tab="pick" title="Pick" onTable={null} member="Shahaf" until="03:30">
      <H1>Pick</H1>
      <Empty plate={<EmptyShelf />} title="Nothing to pick from" action={<Big><Plus size={20} /> Add a Game</Big>}>
        A Pick chooses between Games in the Library. Add two or more and start one here.
      </Empty>
    </Shell>
  );
}
function NoChats() {
  return (
    <Shell tab="chats" title="Chats" onTable={null}>
      <H1>Chats</H1>
      <Empty plate={<BlankPage />} title="No Chats yet" action={<Big><Library size={19} /> Choose a Game to ask about</Big>}>
        Ask about a rule and the answer is kept here, for everyone to read or pick up again next week.
      </Empty>
    </Shell>
  );
}
function NoGameChats() {
  const starters = ["Which character is easiest for a first game?", "Can you draw the order of a combat round?"];
  return (
    <GameScreen g={sts} onTable={{ g: sts }} ask={
      <div>
        <AskBar placeholder="Ask about Slay the Spire…" />
        <div className="mt-4 flex items-center gap-3">
          <div className="shrink-0"><BlankPage size={62} /></div>
          <p className={`${f.serif} text-[18px] leading-snug text-[var(--muted)]`}>Nobody has asked about it yet. Try one of these, or use your own words.</p>
        </div>
        <ul className="mt-3 space-y-2">
          {starters.map((s) => <li key={s}><button className={`flex min-h-14 w-full items-center gap-3 rounded-lg border border-[var(--line)] px-4 py-2.5 text-left ${f.serif} text-[18px] italic leading-snug`} style={{ background: "var(--bg-2)" }}><Feather size={17} className="shrink-0 text-[var(--gold)]" /><span className="flex-1">{s}</span></button></li>)}
        </ul>
      </div>
    } />
  );
}
function NoRulebook() {
  const add = <Big><ScrollText size={19} /> Add its Rulebook</Big>;
  return (
    <GameScreen g={blood} onTable={{ g: blood }}
      ask={<Empty tight plate={<ClosedTome size={84} />} title="No Rulebook yet" action={add}>Answers come only from the Rulebook. Add its PDF to ask about Blood Rage.</Empty>}
      rules={<Empty tight plate={<ClosedTome size={84} />} title="No Rules to browse yet" action={add}>Add the Rulebook&apos;s PDF to search and read its Rules here.</Empty>}
      learn={<Empty tight plate={<ClosedTome size={84} />} title="No Tutorial yet" action={add}>The Tutorial is written from the Rulebook. Add its PDF first.</Empty>} />
  );
}
function NoMatch() {
  const [on, setOn] = useState({ players: true, coop: true });
  const rows = library.filter((g) => (!on.players || fits(g, 8)) && (!on.coop || g.modes.includes("Co-op")));
  const opts = [
    { label: "Any number of players", n: library.filter((g) => g.modes.includes("Co-op")), go: () => setOn({ ...on, players: false }) },
    { label: "Any Mode", n: library.filter((g) => fits(g, 8)), go: () => setOn({ ...on, coop: false }) },
  ];
  return (
    <Shell tab="library" title="Library">
      <H1>The Library</H1>
      <div className="flex flex-wrap gap-2 lg:mt-5">
        <Chip on={on.players} caret onClick={() => setOn({ ...on, players: !on.players })}>{on.players ? "8 players" : "Players"}</Chip>
        <Chip on={on.coop} caret onClick={() => setOn({ ...on, coop: !on.coop })}>{on.coop ? "Co-op" : "Modes"}</Chip>
        <Chip caret>Time</Chip><Chip caret>Weight</Chip><Chip caret>Rulebook</Chip>
      </div>
      {rows.length === 0 ? (
        <div className="mx-auto max-w-md pt-8 text-center">
          <h2 className={`${f.sc} text-[27px] font-bold leading-tight`}>No Game fits both</h2>
          <p className={`mt-2 ${f.serif} text-[18px] leading-snug text-[var(--muted)]`}>Nothing in the Library is co-op for 8 players. Loosen one:</p>
          <ul className="mt-5 space-y-2 text-left">
            {opts.map((o) => (
              <li key={o.label}><button onClick={o.go} className="flex min-h-16 w-full items-center gap-3 rounded-lg border border-[var(--line)] px-4 py-2.5 text-left hover:border-[var(--gold)]" style={{ background: "var(--bg-2)" }}>
                <X size={18} className="text-[var(--gold)]" />
                <span className="flex-1"><span className={`block ${f.sc} text-[18px] font-bold`}>{o.label}</span><span className={`block ${f.sans} text-[14px] text-[var(--muted)]`}>{o.n.map((g) => g.name).join(", ")}</span></span>
                <span className={`${f.sc} text-[15px] text-[var(--gold)]`}>{o.n.length} {o.n.length === 1 ? "Game" : "Games"}</span>
              </button></li>
            ))}
          </ul>
          <button onClick={() => setOn({ players: false, coop: false })} className={`mt-3 min-h-11 px-3 ${f.sans} text-[15px] text-[var(--gold)] underline underline-offset-2`}>Clear all filters</button>
        </div>
      ) : (
        <><p className={`mt-4 ${f.serif} text-[16px] italic text-[var(--muted)]`}>{rows.length} of {library.length} Games</p><div className="mt-2"><ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">{rows.map((g) => <li key={g.id} className={`flex min-h-14 items-center ${f.serif} text-[19px] font-bold`}>{g.name}</li>)}</ul></div></>
      )}
    </Shell>
  );
}

/* ── The laptop isn't answering ────────────────────────────────── */
function LaptopLost() {
  const [s, setS] = useState<"lost" | "trying" | "back">("lost");
  const retry = () => { setS("trying"); setTimeout(() => setS("back"), 1600); };
  const banner = s === "back" ? undefined : (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} role="status" className="border-b-2 border-[var(--blood)] px-4 py-4 lg:px-8" style={{ background: "var(--bg-2)" }}>
      <div className="mx-auto flex max-w-5xl gap-4">
        <div className="shrink-0"><Candle lit={false} size={76} /></div>
        <div className="min-w-0 flex-1">
          <h2 className={`${f.sc} text-[22px] font-bold leading-tight`}>Can&apos;t reach the laptop</h2>
          <p className={`mt-1 ${f.sans} text-[15px] leading-snug`}>You can still read this page. Asking and changes wait until it&apos;s back.</p>
          <ul className={`mt-2.5 space-y-1.5 ${f.sans} text-[15px] leading-snug text-[var(--muted)]`}>
            <li className="flex gap-2"><Wifi size={17} className="mt-0.5 shrink-0 text-[var(--gold)]" /> Are you on the house Wi-Fi?</li>
            <li className="flex gap-2"><Laptop size={17} className="mt-0.5 shrink-0 text-[var(--gold)]" /> Is Shahaf&apos;s laptop open and awake?</li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button onClick={retry} disabled={s === "trying"} className={`flex h-11 items-center gap-2 rounded-md border border-[var(--gold)] px-4 ${f.sc} text-[16px] font-bold text-[var(--gold)]`}>{s === "trying" ? <LoaderCircle size={17} className="animate-spin" /> : <RotateCcw size={17} />}{s === "trying" ? "Trying…" : "Try again"}</button>
            <span className={`${f.sans} text-[14px] text-[var(--muted)]`}>It also keeps trying by itself.</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
  return (
    <Shell tab="library" title="Library" banner={banner} onTable={{ g: rootG, ex: "Riverfolk", off: s !== "back" }} toast={s === "back" ? "The laptop is back" : undefined}>
      <H1>The Library</H1>
      <div className="lg:mt-5"><Ledger /></div>
    </Shell>
  );
}

/* ── In the Chat: the model ────────────────────────────────────── */
const earlier = (rootChat.filter((i) => !isDivider(i)) as Exchange[]).slice(0, 2);
function ChatLeaf({ children, folded = true }: { children: React.ReactNode; folded?: boolean }) {
  return (
    <div className="relative mt-4 rounded-sm px-4 pt-4 pb-6 sm:px-7 shadow-[0_18px_50px_rgba(0,0,0,.35)] grain" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
      {folded && earlier.map((e) => <FoldedRow key={e.id} e={e} onOpen={() => {}} />)}
      <article className={folded ? "mt-5" : ""}>
        <div className="flex items-center gap-2"><Avatar name={asking.by} size={22} /><span className={`${f.sc} text-[14px] tracking-wider text-[var(--page-muted)]`}>{asking.by} asks · {asking.at}</span></div>
        <p className={`mt-1.5 ${f.serif} text-[21px] italic leading-snug`}>&ldquo;{asking.question}&rdquo;</p>
        {children}
      </article>
    </div>
  );
}
function FoundRules({ n }: { n: number }) {
  return (
    <ul className="mt-2 space-y-2">
      {found.slice(0, n).map((c) => (
        <li key={c.label}><button className="flex w-full items-center gap-3 rounded-sm border border-[var(--page-muted)]/30 bg-black/[.03] p-2 text-left">
          <PagePeek c={c} w={34} />
          <span className="min-w-0"><span className={`block ${f.sc} text-[15px] font-bold text-[var(--blood)]`}>{mark(c)} <span className={`${f.sans} text-[13px] font-normal text-[var(--page-muted)]`}>{c.book}</span></span><span className={`block ${f.sans} text-[14px] leading-tight`}>{c.gist}</span></span>
        </button></li>
      ))}
    </ul>
  );
}
function ModelDown() {
  return (
    <ChatScreen dock={<AskBar placeholder="Ask a follow-up…" />} body={
      <ChatLeaf>
        <div role="alert" className="mt-4 flex items-center gap-3.5">
          <BrokenSeal ch="!" />
          <div>
            <div className={`${f.sc} text-[28px] font-extrabold leading-[0.95] text-[var(--page-muted)]`}>No answer came</div>
            <div className={`mt-1 ${f.serif} text-[16px] italic leading-snug text-[var(--page-muted)]`}>The model on the laptop didn&apos;t reply.</div>
          </div>
        </div>
        <TaperRule />
        <p className={`${f.serif} text-[18px] leading-snug`}>Your Question is kept. Ask it again, or read the Rules it found.</p>
        <button className={`mt-3 flex h-12 items-center gap-2 rounded-full bg-[var(--blood)] px-6 ${f.sc} text-[17px] font-bold text-[#fbe5cf]`}><RotateCcw size={17} /> Ask again</button>
        <div className={`mt-5 flex items-center gap-1.5 ${f.sc} text-[14px] tracking-[.12em] text-[var(--page-muted)]`}><BookOpen size={15} /> Rules found for it</div>
        <FoundRules n={3} />
        <p className={`mt-4 ${f.sans} text-[14px] leading-snug text-[var(--page-muted)]`}>Still nothing the second time? Tell Shahaf: the model may need starting again on the laptop.</p>
      </ChatLeaf>
    } />
  );
}
function Waking() {
  const steps = [{ t: "5 Rules found", s: "done" }, { t: "Waking the model", s: "now" }, { t: "Writing the answer", s: "next" }];
  return (
    <ChatScreen sub="Root · Riverfolk in play · first Question" dock={<AskBar placeholder="Ask now · it queues" />} body={
      <>
        <ChatLeaf folded={false}>
          <div role="status" className="mt-4 flex items-center gap-3">
            <div className="shrink-0"><Candle size={84} /></div>
            <div>
              <div className={`${f.sc} text-[23px] font-bold leading-tight`}>Waking the model</div>
              <p className={`mt-1 ${f.serif} text-[16px] italic leading-snug text-[var(--page-muted)]`}>The first Question of the night takes longer. After this, about 30 seconds each.</p>
            </div>
          </div>
          <TaperRule />
          <div className="flex items-start justify-between gap-3">
            <ol className="space-y-1.5 pt-1.5">
              {steps.map((x) => (
                <li key={x.t} className={`flex items-center gap-2 ${f.sans} text-[15px] ${x.s === "now" ? "font-bold text-[var(--blood)]" : x.s === "next" ? "text-[var(--page-muted)]" : ""}`}>
                  <span className="grid h-5 w-5 place-items-center">{x.s === "done" ? <Check size={16} /> : x.s === "now" ? <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.4 }} className="h-2.5 w-2.5 rounded-full bg-[var(--blood)]" /> : <span className="h-2 w-2 rounded-full bg-[var(--page-muted)]/40" />}</span>{x.t}
                </li>
              ))}
            </ol>
            <button className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm border border-[var(--page-muted)]/40 px-3 ${f.sans} text-[14px] font-bold text-[var(--page-muted)]`}><Square size={12} fill="currentColor" /> Stop</button>
          </div>
          <div className={`mt-5 flex items-center gap-1.5 ${f.sc} text-[14px] tracking-[.12em] text-[var(--page-muted)]`}><BookOpen size={15} /> Read ahead while you wait</div>
          <FoundRules n={3} />
          <Queued />
        </ChatLeaf>
      </>
    } />
  );
}

/* ── A Rulebook that can't be read ─────────────────────────────── */
const causes = [
  { k: "Locked", lock: true, t: "It's locked with a password", d: "Open the PDF where it was saved, save a copy without the password, and choose that copy.", b: "Choose another PDF" },
  { k: "Damaged", t: "The file is damaged", d: "It won't open all the way through. Download or copy it again and choose the new one.", b: "Choose another PDF" },
  { k: "Not a PDF", t: "That isn't a PDF", d: "Rulebooks are read from PDF files. This one is a photo (.jpg).", b: "Choose a PDF" },
  { k: "No Rules", t: "No Rules found in it", d: "The pages opened, but the text on them couldn't be made out. Scanned or photographed pages often do this; a PDF from the publisher reads best.", b: "Choose another PDF" },
];
function Unreadable() {
  const [c, setC] = useState(causes[0]);
  return (
    <Flow title="Add a Rulebook to Root" steps={["Documents", "Reading", "Check"]} at={1} back={false} skip="Leave it out" next={c.b}>
      <div className={`mb-4 flex flex-wrap items-center gap-1.5 rounded-md border border-dashed border-[var(--line)] p-2 ${f.sans} text-[13px] text-[var(--muted)]`}>
        <span className="px-1">Prototype: the reason</span>
        {causes.map((x) => <button key={x.k} aria-pressed={x === c} onClick={() => setC(x)} className={`min-h-8 rounded-full border px-2.5 ${x === c ? "border-[var(--ink)] text-[var(--ink)]" : "border-[var(--line)]"}`}>{x.k}</button>)}
      </div>
      <div role="alert" className="flex flex-col items-center text-center">
        <ClosedTome lock={c.lock} size={126} />
        <h1 className={`mt-4 ${f.sc} text-[28px] font-bold leading-tight [text-wrap:balance]`}>{c.t}</h1>
        <p className={`mt-1 ${f.sans} text-[15px] text-[var(--muted)]`}>{c.k === "Not a PDF" ? "law-of-root.jpg" : "Root_Base_Law_Oct_2025.pdf"}</p>
        <p className={`mt-3 max-w-md ${f.serif} text-[18px] leading-snug [text-wrap:pretty]`}>{c.d}</p>
      </div>
      <div className="mt-7 space-y-2">
        <div className={`${f.sc} text-[14px] tracking-[.14em] text-[var(--muted)]`}>Root&apos;s documents</div>
        {[{ n: "The Law of Root", s: "Not read", ok: false }, { n: "Learning to Play", s: "Read · 60 Rules", ok: true }].map((d) => (
          <div key={d.n} className={`flex min-h-14 items-center gap-3 rounded-md border px-3 ${d.ok ? "border-[var(--line)]" : "border-[var(--blood)]"}`} style={{ background: "var(--bg-2)" }}>
            <FileText size={20} className={d.ok ? "text-[var(--gold)]" : "text-[var(--blood)]"} />
            <span className={`flex-1 ${f.serif} text-[18px] font-bold`}>{d.n}</span>
            <span className={`flex items-center gap-1 ${f.sans} text-[14px] ${d.ok ? "text-[var(--muted)]" : "font-bold text-[var(--blood)]"}`}>{d.ok ? <Check size={15} /> : <X size={15} />}{d.s}</span>
          </div>
        ))}
        <p className={`pt-1 ${f.sans} text-[14px] leading-snug text-[var(--muted)]`}>Leave it out and Root still answers from Learning to Play. You can add this one later from About.</p>
      </div>
    </Flow>
  );
}

export const screens = [
  { key: "voice", label: "1 · Voice and words" },
  { key: "first", label: "2 · Very first start" },
  { key: "nogames", label: "3 · No Games yet" },
  { key: "nopick", label: "4 · Pick with no Games" },
  { key: "nochats", label: "5 · No Chats yet" },
  { key: "nogamechats", label: "6 · A Game nobody asked about" },
  { key: "norulebook", label: "7 · A Game without a Rulebook" },
  { key: "nomatch", label: "8 · No Game fits the filters" },
  { key: "waking", label: "9 · Waiting: first Question" },
  { key: "wrongpin", label: "10 · Wrong PIN" },
  { key: "wrongpin3", label: "11 · Wrong PIN, third time" },
  { key: "ended", label: "12 · Sign-in ended (8 h)" },
  { key: "laptop", label: "13 · Laptop not answering" },
  { key: "model", label: "14 · Model not answering" },
  { key: "unreadable", label: "15 · Rulebook can't be read" },
];

export function Screen({ screen }: { screen: string }) {
  switch (screen) {
    case "voice": return <VoicePage />;
    case "first": return <FirstStart />;
    case "nogames": return <NoGames />;
    case "nopick": return <NoGamesPick />;
    case "nochats": return <NoChats />;
    case "nogamechats": return <NoGameChats />;
    case "norulebook": return <NoRulebook />;
    case "nomatch": return <NoMatch />;
    case "waking": return <Waking />;
    case "wrongpin": return <WrongPin />;
    case "wrongpin3": return <WrongPin tries0={3} />;
    case "ended": return <Ended />;
    case "laptop": return <LaptopLost />;
    case "model": return <ModelDown />;
    case "unreadable": return <Unreadable />;
  }
  return null;
}
