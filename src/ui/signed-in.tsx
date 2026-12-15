"use client";
// Nothing of the app shows until this phone is signed in.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import type { Me } from "@/shared/members";
import { call, CANT_REACH, SIGNED_OUT } from "./api";
import { Ended } from "./ended";
import { BigButton } from "./kit";
import { SignIn } from "./sign-in";
import { clockTime } from "./time";

/** A confirmation that fades. Problems never do; don't put them here. */
type Toast = string | null;

type SignInState = {
  me: Me;
  toast: Toast;
  /** Shows a confirmation that fades. */
  say: (toast: string) => void;
  signedOut: () => void;
};

const SignInContext = createContext<SignInState | null>(null);

export function useSignIn() {
  const signIn = useContext(SignInContext);
  if (!signIn) throw new Error("Only inside <SignedIn>");
  return signIn;
}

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

  // The sign-in can end with the screen open: at its time, while the phone slept, or as a request found out.
  const [ended, setEnded] = useState(false);
  const until = typeof me === "object" ? me?.until : undefined;
  useEffect(() => {
    if (!until || ended) return;
    const look = () =>
      call<Me>("GET", "/api/me").then(
        ({ status }) => status === 401 && setEnded(true),
        () => {}, // Out of reach: the page stays readable.
      );
    let timer = setTimeout(async function atItsEnd() {
      await look();
      timer = setTimeout(atItsEnd, 30_000);
    }, Math.max(Date.parse(until) - Date.now(), 0) + 500);
    const seen = () => document.visibilityState === "visible" && void look();
    const told = () => setEnded(true);
    document.addEventListener("visibilitychange", seen);
    window.addEventListener(SIGNED_OUT, told);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener(SIGNED_OUT, told);
    };
  }, [until, ended]);

  const signedOut = useCallback(() => {
    setEnded(false);
    setMe(null);
  }, []);

  function signedIn(next: Me, joined: boolean) {
    setEnded(false);
    setMe(next);
    setToast(joined ? `You've joined, ${next.member.name}` : `Signed in as ${next.member.name} until ${clockTime(next.until)}`);
  }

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
        <SignIn onSignedIn={signedIn} />
      ) : (
        // Keyed by Member: the same one carries on where they were, another starts afresh.
        <SignInContext key={me.member.id} value={{ me, toast, say: setToast, signedOut }}>
          {children}
          {ended && <Ended me={me} onSignedIn={(next) => signedIn(next, false)} />}
        </SignInContext>
      )}
    </MotionConfig>
  );
}
