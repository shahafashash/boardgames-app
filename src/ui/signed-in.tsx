"use client";
// Nothing of the app shows until this phone is signed in.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import type { Me } from "@/shared/members";
import { call, CANT_REACH } from "./api";
import { BigButton } from "./kit";
import { SignIn } from "./sign-in";

/** A confirmation that fades. Problems never do; don't put them here. */
type Toast = string | null;

const SignInContext = createContext<{ me: Me; toast: Toast; say: (line: string) => void } | null>(null);

export function useSignIn() {
  const signIn = useContext(SignInContext);
  if (!signIn) throw new Error("Only inside <SignedIn>");
  return signIn;
}

const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const signedInUntil = (me: Me) => clockTime(me.until);

export function SignedIn({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null | "loading" | "unreachable">("loading");
  const [toast, setToast] = useState<Toast>(null);

  const check = useCallback(() => {
    setMe("loading");
    call<Me>("GET", "/api/me").then(
      ({ status, body }) => setMe(status === 200 ? body : null),
      () => setMe("unreachable"),
    );
  }, []);
  useEffect(check, [check]);

  useEffect(() => {
    if (!toast) return;
    const fade = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(fade);
  }, [toast]);

  return (
    <MotionConfig reducedMotion="user">
      {me === "loading" ? null : me === "unreachable" ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
          <p role="alert" className="text-balance font-serif text-[20px]">{CANT_REACH}</p>
          <BigButton className="max-w-xs" onClick={check}>Try again</BigButton>
        </div>
      ) : me === null ? (
        <SignIn
          onSignedIn={(signIn, joined) => {
            setMe(signIn);
            setToast(joined ? `You've joined, ${signIn.member.name}` : `Signed in as ${signIn.member.name} until ${clockTime(signIn.until)}`);
          }}
        />
      ) : (
        <SignInContext value={{ me, toast, say: setToast }}>{children}</SignInContext>
      )}
    </MotionConfig>
  );
}
