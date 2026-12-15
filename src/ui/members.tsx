"use client";
// Members & PINs, on the laptop only: the Host resets a forgotten PIN.
import { useCallback, useEffect, useState } from "react";
import { Check, Info, KeyRound, Laptop } from "lucide-react";
import type { Me, RosterMember } from "@/shared/members";
import { call, CANT_REACH } from "./api";
import { Avatar, BigButton, PageTitle } from "./kit";
import { Sheet } from "./sheet";
import { useSignIn } from "./signed-in";
import { clockTime } from "./time";

const DAY = 24 * 60 * 60 * 1000;

function lastSignedIn(iso: string) {
  const then = new Date(iso);
  const age = Date.now() - then.getTime();
  if (then.toDateString() === new Date().toDateString()) return `Last signed in today at ${clockTime(iso)}`;
  const when = then.toLocaleDateString("en", age < 7 * DAY ? { weekday: "long" } : { day: "numeric", month: "long" });
  return `Last signed in ${when}`;
}

/** What the list says under a name. */
function note(member: RosterMember, me: Me) {
  if (member.newPin) return "Chooses a new PIN at next sign-in";
  if (member.id === me.member.id) return "The Host · signed in on this laptop";
  // Within one sign-in's length is tonight.
  if (member.joinedAt && Date.now() - Date.parse(member.joinedAt) < DAY / 3) return `Joined tonight at ${clockTime(member.joinedAt)}`;
  if (member.until) return `Signed in on ${member.devices} ${member.devices === 1 ? "phone" : "phones"} until ${clockTime(member.until)}`;
  return member.lastSignedInAt ? lastSignedIn(member.lastSignedInAt) : "Not signed in lately";
}

export function Members() {
  const { me, say } = useSignIn();
  const [roster, setRoster] = useState<RosterMember[] | "unreachable" | "not-here">();
  const [asking, setAsking] = useState<RosterMember>();
  const [reset, setReset] = useState<number[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    call<{ members: RosterMember[] }>("GET", "/api/roster").then(
      ({ status, body }) => {
        if (status === 200) setRoster(body.members);
        else if (status === 403) setRoster("not-here");
      },
      () => setRoster("unreachable"),
    );
  }, []);
  useEffect(load, [load]);

  async function resetPin(member: RosterMember) {
    setFailed(false);
    try {
      const { status } = await call("POST", "/api/pin-resets", { memberId: member.id });
      if (status === 401) return;
      setAsking(undefined);
      if (status === 200) {
        setReset((done) => [...done, member.id]);
        say(`${member.name}'s PIN is reset`);
      }
      load();
    } catch {
      setFailed(true);
    }
  }

  if (!roster) return null;
  if (roster === "not-here") return <p className="mx-auto max-w-md py-10 text-center font-serif text-[19px]">Only the laptop running Game Night shows this page.</p>;
  if (roster === "unreachable")
    return (
      <div className="flex flex-col items-center gap-5 py-10 text-center">
        <p role="alert" className="text-balance font-serif text-[20px]">
          {CANT_REACH}
        </p>
        <BigButton className="max-w-xs" onClick={load}>
          Try again
        </BigButton>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle>Members &amp; PINs</PageTitle>
      <p className="flex items-start gap-2 font-sans text-[14px] leading-snug text-muted lg:mt-3">
        <Laptop size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden />
        Only this laptop shows this page, because it runs Game Night. A reset PIN can&apos;t be seen by anyone, you included: the Member chooses a new one.
      </p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {roster.map((member) => (
          <li key={member.id} className="flex min-h-[68px] items-center gap-3 py-2">
            <Avatar {...member} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-[19px] font-bold leading-tight">{member.name}</span>
              <span className="block font-sans text-[13px] text-muted">{note(member, me)}</span>
            </span>
            {member.id === me.member.id ? null : member.newPin && reset.includes(member.id) ? (
              <span className="inline-flex items-center gap-1 font-sc text-[14px] text-gold">
                <Check size={16} aria-hidden /> Reset
              </span>
            ) : (
              !member.newPin && (
                <button
                  type="button"
                  onClick={() => setAsking(member)}
                  aria-label={`Reset PIN for ${member.name}`}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-line px-3.5 font-sc text-[15px] hover:border-gold"
                >
                  <KeyRound size={15} aria-hidden /> Reset PIN
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      {asking && (
        <Sheet
          title={`Reset ${asking.name}'s PIN?`}
          sub={`${asking.name} chooses a new PIN the next time they sign in.`}
          onClose={() => {
            setAsking(undefined);
            setFailed(false);
          }}
          footer={
            <>
              {failed && (
                <p role="alert" className="mb-2 font-sans text-[15px] font-bold text-blood">
                  {CANT_REACH}
                </p>
              )}
              <div className="flex gap-3">
                <button type="button" onClick={() => setAsking(undefined)} className="h-12 flex-1 rounded-md border border-line font-sc text-[16px]">
                  Cancel
                </button>
                <button type="button" onClick={() => resetPin(asking)} className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-md bg-seal px-3 font-sc text-[16px] font-bold text-on-seal">
                  <KeyRound size={17} aria-hidden /> Reset {asking.name}&apos;s PIN
                </button>
              </div>
            </>
          }
        >
          <div className="flex items-center gap-3 pt-1">
            <Avatar {...asking} size={44} />
            <div>
              <div className="font-serif text-[20px] font-bold">{asking.name}</div>
              <div className="font-sans text-[13px] text-muted">{note(asking, me)}</div>
            </div>
          </div>
          <ul className="mt-4 space-y-2 font-sans text-[15px] leading-snug">
            <li className="flex gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden /> {asking.name}&apos;s Chats and Questions stay.
            </li>
            <li className="flex gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden /> Anywhere {asking.name} is signed in now stays signed in.
            </li>
            <li className="flex gap-2">
              <Info size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden /> Until {asking.name} signs in, anyone who taps {asking.name}&apos;s name chooses the PIN, so tell {asking.name} now.
            </li>
          </ul>
        </Sheet>
      )}
    </div>
  );
}
