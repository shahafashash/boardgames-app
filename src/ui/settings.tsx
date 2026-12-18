"use client";
// Your own menu: who is signed in and until when, this device's look, and the way out.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, Flag, KeyRound, Laptop, LogOut, Moon, Smartphone, Sun } from "lucide-react";
import { call, CANT_REACH } from "./api";
import { Avatar } from "./kit";
import { useLook, type Look } from "./look";
import { Sheet } from "./sheet";
import { signedInUntil, useSignIn } from "./signed-in";

export function Settings({ onClose }: { onClose: () => void }) {
  const { me, signedOut } = useSignIn();
  const [look, setLook] = useLook();
  const [onLaptop, setOnLaptop] = useState<boolean>();
  const [unreachable, setUnreachable] = useState(false);
  const device = onLaptop ? "laptop" : "phone";

  useEffect(() => {
    call<{ onLaptop: boolean }>("GET", "/api/laptop").then(
      ({ status, body }) => status === 200 && setOnLaptop(body.onLaptop),
      () => setUnreachable(true),
    );
  }, []);

  async function signOut() {
    setUnreachable(false);
    try {
      await call("POST", "/api/sign-outs", {});
      signedOut();
    } catch {
      setUnreachable(true);
    }
  }

  const looks: { value: Look; label: string; sub: string; icon: typeof Sun }[] = [
    { value: "vellum", label: "Vellum", sub: "Light", icon: Sun },
    { value: "candlelit", label: "Candlelit", sub: "Dark", icon: Moon },
    { value: "device", label: `Like this ${device}`, sub: "Follows it", icon: onLaptop ? Laptop : Smartphone },
  ];

  return (
    <Sheet
      title="Settings"
      onClose={onClose}
      footer={
        <>
          {unreachable && (
            <p role="alert" className="mb-2 font-sans text-[15px] font-bold text-blood">
              {CANT_REACH}
            </p>
          )}
          <button type="button" onClick={signOut} className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-blood font-sc text-[17px] font-bold text-blood">
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </>
      }
    >
      <div className="space-y-6 pt-2">
        <div className="flex items-center gap-3">
          <Avatar {...me.member} size={44} />
          <div className="min-w-0">
            <div className="truncate font-serif text-[20px] font-bold leading-tight">
              {me.member.name}
              {onLaptop && <span className="ml-2 font-sc text-[13px] font-normal tracking-wider text-gold">Host</span>}
            </div>
            <div className="font-sans text-[14px] text-muted">
              Signed in on this {device} until {signedInUntil(me)}
            </div>
          </div>
        </div>
        <fieldset>
          <legend className="font-sc text-[13px] tracking-[.14em] text-muted">Look</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-line p-1">
            {looks.map(({ value, label, sub, icon: Icon }) => (
              <label
                key={value}
                className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-1 text-center text-muted has-checked:bg-gold has-checked:text-gold-ink has-focus-visible:outline-2 has-focus-visible:outline-gold"
              >
                <input type="radio" name="look" value={value} checked={look === value} onChange={() => setLook(value)} className="sr-only" />
                <Icon size={18} aria-hidden />
                <span className="font-sc text-[14px] font-bold leading-tight">{label}</span>
                <span className="font-sans text-[12px] leading-tight opacity-80">{sub}</span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 font-sans text-[13px] text-muted">Saved on this {device} only.</p>
        </fieldset>
        {onLaptop ? (
          <>
            <Link href="/members" onClick={onClose} className="flex items-center gap-3 rounded-lg border border-gold/60 bg-bg p-3.5">
              <KeyRound size={20} className="text-gold" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-sc text-[17px] font-bold text-gold">Members &amp; PINs</span>
                <span className="block font-sans text-[13px] leading-snug text-muted">Only on this laptop, the one running Game Night</span>
              </span>
              <ChevronRight size={20} className="text-muted" aria-hidden />
            </Link>
            <a href="/api/questions/flagged" download="flagged-answers.md" className="flex items-center gap-3 rounded-lg border border-line bg-bg p-3.5">
              <Flag size={20} className="text-gold" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-sc text-[17px] font-bold text-gold">Flagged answers</span>
                <span className="block font-sans text-[13px] leading-snug text-muted">Download them for the Question test set</span>
              </span>
              <Download size={20} className="text-muted" aria-hidden />
            </a>
          </>
        ) : (
          onLaptop === false && <p className="font-sans text-[14px] leading-snug text-muted">Signing out keeps your Chats. Forgot your PIN later? The Host can reset it.</p>
        )}
      </div>
    </Sheet>
  );
}
