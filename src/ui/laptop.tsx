"use client";
// The laptop's own page: what friends scan to join. Nobody signs in here.
import { useEffect, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { LoaderCircle, Plug, RotateCcw } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { JoinCodes } from "@/shared/join-codes";
import type { ModelState } from "@/shared/model";
import { call } from "./api";
import { Flourish, Wordmark } from "./kit";
import { Candle } from "./plates";

/** How often to ask again, so the codes follow the laptop to a new address. */
const EVERY_MS = 3000;

type State = JoinCodes | "loading" | "elsewhere" | "stopped";

export function LaptopScreen() {
  const [state, setState] = useState<State>("loading");
  const [down, setDown] = useState(false);

  useEffect(() => {
    let next: ReturnType<typeof setTimeout>;
    let left = false;
    async function look() {
      const found = await call<JoinCodes>("GET", "/api/join-codes").then(
        ({ status, body }) => (status === 200 ? body : status === 403 ? "elsewhere" : "stopped"),
        () => "stopped" as const,
      );
      // Only a laptop that is showing the codes is asked about its model.
      const model = typeof found === "object" ? await call<ModelState>("GET", "/api/model").then(({ status, body }) => status === 200 && body.down, () => false) : false;
      if (left) return;
      setDown(model);
      setState(found);
      next = setTimeout(look, EVERY_MS);
    }
    void look();
    return () => {
      left = true;
      clearTimeout(next);
    };
  }, []);

  if (state === "loading") return null;
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex min-h-dvh max-w-4xl flex-col items-center justify-center px-5 py-8 text-center">
        {state === "elsewhere" ? (
          <Away title="This page is for the laptop" plate={<Candle />}>
            It shows the codes friends scan to join.
            <br />
            <OpenApp className="mt-6">Go to the Library</OpenApp>
          </Away>
        ) : state === "stopped" ? (
          <Away title="Game Night has stopped" plate={<Candle lit={false} />} alert>
            To start it again, type <b className="font-sans">gamenight</b> in Terminal.
          </Away>
        ) : (
          <Join {...state} down={down} started={setDown} />
        )}
      </main>
    </MotionConfig>
  );
}

function Join({ name, number, down, started }: JoinCodes & { down: boolean; started: (down: boolean) => void }) {
  return (
    <>
      {/* First: the Host has something to do before anything else. */}
      {down && <ModelDown started={started} />}
      <Wordmark size={30} />
      <div className="mt-1">
        <Flourish />
      </div>
      <h1 className="mt-3 text-balance font-sc text-[38px] font-bold leading-none tracking-wide lg:text-[46px]">Scan to join</h1>
      {number ? (
        <>
          <p className="mt-3 text-balance font-serif text-[19px] leading-snug text-muted">Join the house Wi-Fi, then point your phone&apos;s camera at a code.</p>
          <div className="mt-7 flex w-full flex-col items-center justify-center gap-5 md:flex-row md:items-stretch">
            {name && <Code url={name} label="Scan this one" main />}
            <Code url={number} label={name ? "If that one won't open" : "Scan this one"} main={!name} />
          </div>
        </>
      ) : (
        <div role="alert" className="mt-7 flex flex-col items-center">
          <Candle lit={false} />
          <p className="mt-4 max-w-md text-balance font-serif text-[21px] leading-snug">The laptop isn&apos;t on Wi-Fi. Join the house Wi-Fi and the codes will appear here.</p>
        </div>
      )}
      <div className="mt-7 flex max-w-xl items-start gap-3 rounded-lg border border-gold/60 bg-bg-2 p-4 text-left">
        <Plug size={22} className="mt-0.5 shrink-0 text-gold" aria-hidden />
        <p className="font-sans text-[16px] leading-snug">
          <b>Plug the laptop in and leave the lid open.</b> To end the night, press Ctrl+C in Terminal.
        </p>
      </div>
      <OpenApp className="mt-3">Use Game Night on this laptop</OpenApp>
    </>
  );
}

/** The model stopped and starting it again did not work: the Host can try again from here. */
function ModelDown({ started }: { started: (down: boolean) => void }) {
  const [trying, setTrying] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    setTrying(true);
    setFailed(false);
    const now = await call<ModelState>("POST", "/api/model/start", {}).then(
      ({ status, body }) => (status === 200 ? body.down : true),
      () => true,
    );
    setTrying(false);
    setFailed(now);
    started(now);
  }

  return (
    <div role="alert" className="mb-6 flex max-w-xl flex-col items-start gap-3 rounded-lg border border-blood/70 bg-bg-2 p-4 text-left">
      <p className="font-sans text-[16px] leading-snug">
        <b>The model has stopped.</b> Questions are kept, but none can be answered until it is running.
      </p>
      {failed && <p className="font-sans text-[14px] leading-snug text-muted">It didn&apos;t start. Close other apps to free memory, then try again.</p>}
      <button type="button" onClick={() => void start()} disabled={trying} className="flex h-11 items-center gap-2 rounded-md border border-gold px-4 font-sc text-[16px] font-bold text-gold disabled:opacity-60">
        {trying ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <RotateCcw size={17} aria-hidden />}
        {trying ? "Starting…" : "Start the model again"}
      </button>
    </div>
  );
}

/** A QR code on parchment in both looks: cameras read dark on light best. */
function Code({ url, label, main }: { url: string; label: string; main?: boolean }) {
  return (
    <motion.figure
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex w-full flex-col items-center justify-between rounded-sm bg-page px-5 py-5 text-page-ink shadow-[0_18px_50px_rgba(0,0,0,.25)] ${main ? "max-w-[340px]" : "max-w-[260px] md:self-end"}`}
    >
      <figcaption className="font-sc text-[18px] font-bold tracking-wide text-page-muted">{label}</figcaption>
      <QRCodeSVG value={url} title={`QR code for ${url}`} level="M" bgColor="transparent" fgColor="#24180c" marginSize={2} className="mt-2 h-auto w-full" />
      <div className={`mt-2 break-all font-serif font-bold leading-tight ${main ? "text-[24px]" : "text-[19px]"}`}>{url.replace("http://", "")}</div>
    </motion.figure>
  );
}

function Away({ title, plate, alert, children }: { title: string; plate: React.ReactNode; alert?: boolean; children: React.ReactNode }) {
  return (
    <div role={alert ? "alert" : undefined} className="flex flex-col items-center">
      {plate}
      <h1 className="mt-4 text-balance font-sc text-[30px] font-bold leading-tight tracking-wide">{title}</h1>
      <div className="mt-2 max-w-sm text-balance font-serif text-[19px] leading-snug text-muted">{children}</div>
    </div>
  );
}

function OpenApp({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <Link href="/library" className={`inline-flex min-h-11 items-center px-3 font-sans text-[15px] text-gold underline underline-offset-2 ${className}`}>
      {children}
    </Link>
  );
}
