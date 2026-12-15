"use client";
// PROTOTYPE — the app's voice, as one page to approve (#85). A reference for the build, not a screen in the app.
import { ArrowRight } from "lucide-react";
import { f, bg, TaperRule, Flourish } from "../navigation/kit";

const rules = [
  { t: "Say what happened, then what to do", d: "Two short sentences at most. The button names the next step.", no: "Something went wrong. Please try again later.", yes: "Can't reach the laptop. Are you on the house Wi-Fi?" },
  { t: "Say what's safe", d: "When something stops, tell them what was kept.", no: "Session expired. Please log in.", yes: "Your sign-in ended at 03:48. The Question you were typing is kept." },
  { t: "Use the table's words", d: "Game, Rulebook, Rule, Question, Chat, Pick. The laptop and the model, never server, AI, error, invalid or session.", no: "Invalid credentials.", yes: "That isn't Maya's PIN. Try again." },
  { t: "Name people and Games", d: "Maya, Root, Shahaf's laptop: not user, item or host machine.", no: "Contact your administrator.", yes: "Ask Shahaf to reset it on the laptop." },
  { t: "Leave the fantasy to the pictures", d: "Candles, seals and crests set the mood. The words stay plain: no thee, no jokes when something fails, no exclamation marks.", no: "Alas, the tome is sealed, adventurer!", yes: "It's locked with a password." },
];

const words: { does: string; say: string; was?: string }[] = [
  { does: "Ask a Question", say: "Ask" },
  { does: "Repeat one that failed or may be out of date", say: "Ask again" },
  { does: "Retry anything else", say: "Try again" },
  { does: "Report a wrong answer or Tutorial step", say: "Flag as wrong", was: "“Wrong?” in the Tutorial" },
  { does: "Open an earlier answer", say: "Open that answer", was: "“Open that ruling”" },
  { does: "Start playing a Game", say: "Put on the table" },
  { does: "The Game being played now", say: "On the table", was: "“Now Playing” on a Game's page" },
  { does: "Add to the Library", say: "Add a Game · Expansion · document" },
  { does: "Propose a Game in a Pick", say: "Nominate" },
  { does: "Commit a vote", say: "Lock my vote" },
  { does: "Become a Member", say: "New here, then Join" },
  { does: "Come and go", say: "Sign in · Sign out" },
  { does: "Back out of a question", say: "Cancel", was: "“Keep it” on a PIN reset" },
  { does: "Change something everyone sees", say: "… for everyone" },
];

const small: { when: string; say: string }[] = [
  { when: "The two PINs differ", say: "Those two didn't match. Choose your PIN again." },
  { when: "The name is taken", say: "There's already a Dan. Add a letter, like Dan K." },
  { when: "Search finds no Game", say: "No Game called “catan” in the Library." },
  { when: "Some pages can't be read", say: "Read, except pages 12 and 13. Questions about them may go unanswered." },
  { when: "The Tutorial couldn't be written", say: "The Tutorial didn't get finished. The Rules are ready. Try again" },
  { when: "The Pick was closed by its starter", say: "Maya closed the Pick. Nothing was chosen." },
  { when: "Someone else changed it first", say: "Dan just changed this too. Here's the newest version." },
  { when: "Loading a page", say: "Nothing for the first moment, then grey lines in the page's shape. No words." },
  { when: "Done", say: "A short line that fades: “Blood Rage is in the Library”. Problems never fade; they stay until fixed." },
];

const H = ({ children }: { children: React.ReactNode }) => <h2 className={`${f.sc} text-[25px] font-bold leading-tight text-[var(--blood)]`}>{children}</h2>;

export function VoicePage() {
  return (
    <div className="min-h-dvh px-3 py-6 lg:py-12" style={bg}>
      <div className="mx-auto max-w-4xl rounded-sm px-5 py-7 shadow-[0_18px_50px_rgba(0,0,0,.3)] grain lg:px-12 lg:py-12" style={{ background: "var(--page)", color: "var(--page-ink)" }}>
        <div className={`${f.sans} text-[14px] text-[var(--page-muted)]`}>For approval, not a screen in the app</div>
        <h1 className={`mt-1 ${f.sc} text-[36px] font-extrabold leading-[1.02] lg:text-[46px]`}>How the app speaks</h1>
        <p className={`mt-3 max-w-2xl ${f.serif} text-[20px] leading-snug text-[var(--page-muted)]`}>Like the friend at the table who has read the Rulebook: short, plain, sure of what&apos;s printed and honest about what isn&apos;t.</p>
        <div className="mt-4"><Flourish /></div>

        <ol className="mt-6">
          {rules.map((r) => (
            <li key={r.t} className="border-t border-[var(--page-muted)]/30 py-5 lg:grid lg:grid-cols-[1fr_1.15fr] lg:gap-8">
              <div><h3 className={`${f.sc} text-[20px] font-bold leading-tight [text-wrap:balance]`}>{r.t}</h3><p className={`mt-1 ${f.sans} text-[16px] leading-snug text-[var(--page-muted)]`}>{r.d}</p></div>
              <div className="mt-3 lg:mt-0">
                <p className={`${f.serif} text-[16px] leading-snug text-[var(--page-muted)] line-through decoration-[var(--blood)]/60`}><span className="sr-only">Not: </span>{r.no}</p>
                <p className={`mt-1.5 ${f.serif} text-[20px] font-bold leading-snug`}>{r.yes}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6"><H>One action, one label</H></div>
        <TaperRule />
        <dl>
          {words.map((w) => (
            <div key={w.does} className="grid grid-cols-[1fr_1.1fr] items-baseline gap-4 border-b border-[var(--page-muted)]/25 py-2.5">
              <dt className={`${f.sans} text-[15px] leading-snug text-[var(--page-muted)]`}>{w.does}</dt>
              <dd><span className={`${f.sc} text-[18px] font-bold leading-tight`}>{w.say}</span>{w.was && <span className={`mt-0.5 flex items-start gap-1 ${f.sans} text-[14px] leading-snug text-[var(--blood)]`}><ArrowRight size={14} className="mt-0.5 shrink-0" />Replaces {w.was}</span>}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-9"><H>Smaller messages</H></div>
        <TaperRule />
        <dl className="lg:grid lg:grid-cols-2 lg:gap-x-10">
          {small.map((m) => (
            <div key={m.when} className="border-b border-[var(--page-muted)]/25 py-3">
              <dt className={`${f.sans} text-[14px] text-[var(--page-muted)]`}>{m.when}</dt>
              <dd className={`mt-0.5 ${f.serif} text-[18px] leading-snug`}>{m.say}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
