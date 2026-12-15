"use client";
// One Member's PIN: typing it, or choosing the next one after the Host has reset it.
import { useState } from "react";
import { motion } from "motion/react";
import { KeyRound } from "lucide-react";
import type { ListedMember, Me, Problem } from "@/shared/members";
import { call, CANT_REACH } from "./api";
import { PinPad } from "./pin-pad";

export const Bad = ({ children }: { children: React.ReactNode }) => <b className="text-blood">{children}</b>;

export function PinEntry({
  member,
  prompt = `${member.name}, your PIN`,
  note,
  onSignedIn,
}: {
  member: ListedMember;
  prompt?: string;
  /** The line under the keypad. */
  note?: string;
  onSignedIn: (me: Me) => void;
}) {
  const [choosing, setChoosing] = useState(!!member.newPin);
  const [chosen, setChosen] = useState<string>();
  const [tries, setTries] = useState(0);
  const [problem, setProblem] = useState<"unreachable" | "differ">();
  const many = !choosing && tries >= 3;

  async function send(path: string, pin: string) {
    try {
      const { status, body } = await call<Me | Problem>("POST", path, { memberId: member.id, pin });
      if (status === 200) return onSignedIn(body as Me);
      const refused = (body as Problem).problem;
      // Reset, or chosen on another phone, since this screen was drawn.
      if (refused === "pin-reset") setChoosing(true);
      else if (refused === "pin-chosen") setChoosing(false);
      else setTries((n) => n + 1);
      setChosen(undefined);
    } catch {
      setProblem("unreachable");
    }
  }

  async function onPin(pin: string) {
    setProblem(undefined);
    if (!choosing) return send("/api/sign-ins", pin);
    if (!chosen) return setChosen(pin);
    if (pin === chosen) return send("/api/new-pins", pin);
    setChosen(undefined);
    setProblem("differ");
  }

  return (
    <div className="flex flex-1 flex-col text-center">
      {choosing && (
        <div className="mx-auto mt-4 flex items-center gap-2 rounded-full border border-gold/50 px-3.5 py-1.5 font-sans text-[14px] text-gold">
          <KeyRound size={15} aria-hidden /> The Host reset your PIN
        </div>
      )}
      <div className="mt-4 font-serif text-[21px] italic">
        {!choosing ? prompt : chosen ? "Type it once more" : `${member.name}, choose a new PIN`}
      </div>
      {choosing && <div className="font-sans text-[14px] text-muted">{chosen ? "Step 2 of 2" : "Step 1 of 2 · you'll type it once more"}</div>}
      <PinPad
        compact
        onPin={onPin}
        shake={tries}
        message={
          problem === "unreachable" ? (
            <Bad>{CANT_REACH}</Bad>
          ) : problem === "differ" ? (
            <Bad>Those two didn&apos;t match. Choose your PIN again.</Bad>
          ) : (
            !choosing &&
            tries > 0 && (
              <>
                <Bad>That isn&apos;t {member.name}&apos;s PIN.</Bad> {many ? "Take your time." : "Try again."}
              </>
            )
          )
        }
      />
      {many ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex items-center gap-3 rounded-lg border border-gold/60 bg-bg-2 p-3 text-left">
          <KeyRound size={22} className="shrink-0 text-gold" aria-hidden />
          <p className="font-sans text-[15px] leading-snug">
            <b>Forgotten it?</b> Ask the Host to reset it on the laptop. Your Chats stay.
          </p>
        </motion.div>
      ) : (
        note && !choosing && <p className="mt-4 text-balance font-sans text-[14px] leading-snug text-muted">{note}</p>
      )}
    </div>
  );
}
