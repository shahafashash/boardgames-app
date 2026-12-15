"use client";
// The way in: tap your name and type your PIN, or join.
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { NAME_MAX, nameKey, tidyName, type Me, type Member, type Problem } from "@/shared/members";
import { call, CANT_REACH } from "./api";
import { Avatar, BigButton, Wordmark } from "./kit";
import { PinPad } from "./pin-pad";
import { Candle } from "./plates";

type Done = (me: Me, joined: boolean) => void;

const frame = "mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+18px)]";

const Bad = ({ children }: { children: React.ReactNode }) => <b className="text-blood">{children}</b>;

const taken = (name: string) => `There's already a ${name}. Add a letter, like ${name} K.`;

export function SignIn({ onSignedIn }: { onSignedIn: Done }) {
  const [members, setMembers] = useState<Member[] | "unreachable">();
  const [who, setWho] = useState<Member | "new">();

  const load = useCallback(() => {
    setMembers(undefined);
    call<{ members: Member[] }>("GET", "/api/members").then(
      ({ body }) => setMembers(body.members),
      () => setMembers("unreachable"),
    );
  }, []);
  useEffect(load, [load]);

  if (!members) return null;
  if (members === "unreachable")
    return (
      <div className={`${frame} items-center justify-center gap-5 text-center`}>
        <p role="alert" className="text-balance font-serif text-[20px]">{CANT_REACH}</p>
        <BigButton onClick={load}>Try again</BigButton>
      </div>
    );
  if (members.length === 0) return <Join members={members} onSignedIn={onSignedIn} />;

  const chips = (
    <div className="mt-5 flex flex-wrap justify-center gap-2">
      {members.map((member) => {
        const on = who !== "new" && who?.id === member.id;
        return (
          <button
            key={member.id}
            type="button"
            aria-pressed={on}
            onClick={() => setWho(member)}
            className={`flex h-12 items-center gap-2 rounded-full border pl-1.5 pr-4 font-serif text-[18px] ${on ? "border-gold bg-gold/15" : "border-line"}`}
          >
            <Avatar {...member} /> {member.name}
          </button>
        );
      })}
      <button
        type="button"
        aria-pressed={who === "new"}
        onClick={() => setWho("new")}
        className={`flex h-12 items-center gap-1.5 rounded-full border border-dashed px-4 font-sc text-[16px] ${who === "new" ? "border-gold text-gold" : "border-line text-muted"}`}
      >
        <Plus size={16} aria-hidden /> New here
      </button>
    </div>
  );

  if (who === "new") return <Join members={members} chips={chips} onSignedIn={onSignedIn} />;
  return (
    <div className={frame}>
      <div className="text-center">
        <Wordmark />
      </div>
      {chips}
      {who ? <EnterPin key={who.id} member={who} onSignedIn={onSignedIn} /> : <p className="mt-6 text-center font-serif text-[21px] italic">Tap your name</p>}
    </div>
  );
}

function EnterPin({ member, onSignedIn }: { member: Member; onSignedIn: Done }) {
  const [refused, setRefused] = useState(0);
  const [unreachable, setUnreachable] = useState(false);

  async function signIn(pin: string) {
    setUnreachable(false);
    try {
      const { status, body } = await call<Me>("POST", "/api/sign-ins", { memberId: member.id, pin });
      if (status === 200) onSignedIn(body, false);
      else setRefused((n) => n + 1);
    } catch {
      setUnreachable(true);
    }
  }

  return (
    <div className="flex flex-1 flex-col text-center">
      <div className="mt-6 font-serif text-[21px] italic">{member.name}, your PIN</div>
      <PinPad
        onPin={signIn}
        shake={refused}
        message={
          unreachable ? (
            <Bad>{CANT_REACH}</Bad>
          ) : (
            refused > 0 && (
              <>
                <Bad>That isn&apos;t {member.name}&apos;s PIN.</Bad> Try again.
              </>
            )
          )
        }
      />
      <p className="mt-4 text-balance font-sans text-[14px] leading-snug text-muted">
        Forgot your PIN? The Host can reset it. You stay signed in for 8 hours.
      </p>
    </div>
  );
}

/** Joining: a name, then a PIN typed twice. With no `chips`, this is the first Member ever. */
function Join({ members, chips, onSignedIn }: { members: Member[]; chips?: React.ReactNode; onSignedIn: Done }) {
  const first = !chips;
  const [name, setName] = useState("");
  const [naming, setNaming] = useState(true); // only the first Member names themself on a screen of its own
  const [chosen, setChosen] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [nameProblem, setNameProblem] = useState<string>();

  const holder = members.find((member) => nameKey(member.name) === nameKey(name));

  function refuseName(message: string) {
    setNameProblem(message);
    setChosen(undefined);
    setNaming(true);
  }

  async function onPin(pin: string) {
    setProblem(undefined);
    if (!tidyName(name)) return refuseName("Type your name first.");
    if (holder) return refuseName(taken(holder.name));
    if (!chosen) return setChosen(pin);
    if (pin !== chosen) {
      setChosen(undefined);
      return setProblem("Those two didn't match. Choose your PIN again.");
    }
    try {
      const { status, body } = await call<Me | Problem>("POST", "/api/members", { name, pin });
      if (status === 201) return onSignedIn(body as Me, true);
      const refusal = body as Problem;
      if (refusal.problem === "name-taken") refuseName(taken(refusal.name));
    } catch {
      setProblem(CANT_REACH);
    }
  }

  const nameField = (
    <label className="block text-left">
      <span className="font-sc text-[15px] font-bold tracking-wider text-gold">Your name</span>
      <input
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setNameProblem(undefined);
        }}
        maxLength={NAME_MAX}
        autoComplete="off"
        enterKeyHint="done"
        onKeyDown={(event) => event.key === "Enter" && !first && event.currentTarget.blur()}
        className="mt-1.5 block h-12 w-full rounded-md border-2 border-line bg-bg-2 px-3.5 font-serif text-[19px] outline-none focus:border-gold"
      />
      {nameProblem && (
        <span role="alert" className="mt-1.5 block font-sans text-[16px] leading-snug">
          <Bad>{nameProblem}</Bad>
        </span>
      )}
    </label>
  );

  if (first && naming)
    return (
      <form
        className={`${frame} justify-center`}
        onSubmit={(event) => {
          event.preventDefault();
          if (tidyName(name)) setNaming(false);
          else setNameProblem("Type your name first.");
        }}
      >
        <div className="flex flex-col items-center text-center">
          <Candle size={132} />
          <h1 className="mt-3 font-sc text-[38px] font-bold leading-none tracking-wide text-gold">Game Night</h1>
          <p className="mt-3 text-balance font-serif text-[19px] leading-snug text-muted">Nobody has joined yet. You&apos;re the first.</p>
        </div>
        <div className="mt-7">{nameField}</div>
        <p className="mt-1.5 font-sans text-[14px] text-muted">What your friends call you at the table.</p>
        <BigButton type="submit" className="mt-5">
          Choose a PIN <ArrowRight size={18} aria-hidden />
        </BigButton>
        <p className="mt-5 text-center font-sans text-[14px] leading-snug text-muted">Everyone else joins the same way, on their own phone.</p>
      </form>
    );

  return (
    <div className={frame}>
      <div className="text-center">
        <Wordmark />
      </div>
      {chips}
      {!first && <div className="mt-4">{nameField}</div>}
      <div className="flex flex-1 flex-col text-center">
        <div className={`font-serif text-[21px] italic ${first ? "mt-8" : "mt-4"}`}>
          {chosen ? "Type it once more" : first ? `${tidyName(name)}, choose a 4-digit PIN` : "Choose a 4-digit PIN"}
        </div>
        <div className="font-sans text-[14px] text-muted">
          {chosen ? "Step 2 of 2" : first ? "Step 1 of 2" : "Step 1 of 2 · you'll type it once more"}
        </div>
        <PinPad onPin={onPin} compact={!first} message={problem && <Bad>{problem}</Bad>} />
      </div>
    </div>
  );
}
