"use client";
// The 8 hours are over: ask for the PIN over the same screen, which stays as it was left.
import { useState } from "react";
import { Check } from "lucide-react";
import type { Me } from "@/shared/members";
import { PinEntry } from "./pin-entry";
import { Sheet } from "./sheet";
import { SignIn } from "./sign-in";
import { clockTime } from "./time";

/** A field holding a Question carries `data-question`, so the sheet can say it is kept. */
const typedQuestion = () => [...document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>("[data-question]")].find((field) => field.value.trim())?.value;

export function Ended({ me, onSignedIn }: { me: Me; onSignedIn: (me: Me) => void }) {
  const [someoneElse, setSomeoneElse] = useState(false);
  const [question] = useState(typedQuestion);
  const { name } = me.member;

  if (someoneElse)
    return (
      <Sheet key="others" full title="Sign in">
        <SignIn onSignedIn={onSignedIn} />
      </Sheet>
    );
  return (
    <Sheet key="mine" title={`Still playing, ${name}?`} sub={`Your sign-in ended at ${clockTime(me.until)}, 8 hours after it started.`}>
      <div className="flex flex-col items-center">
        {question && (
          <p className="mt-1 flex items-start gap-2 rounded-md border border-dashed border-line px-3 py-2 font-sans text-[14px] leading-snug">
            <Check size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden />
            <span>
              The Question you were typing is kept: <i className="font-serif text-[16px]">&ldquo;{question}&rdquo;</i>
            </span>
          </p>
        )}
        <div className="flex w-full max-w-sm flex-col">
          <PinEntry member={me.member} prompt="Your PIN to carry on" onSignedIn={onSignedIn} />
        </div>
        <button type="button" onClick={() => setSomeoneElse(true)} className="mt-2 min-h-11 px-3 font-sans text-[15px] text-gold underline underline-offset-2">
          Not {name}? Choose another name
        </button>
      </div>
    </Sheet>
  );
}
