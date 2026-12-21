"use client";
// The frame of every tab: tabs along the bottom of a phone, a sidebar on a laptop.
import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, Dices, Library, MessagesSquare, Settings2 } from "lucide-react";
import { ChatSheet } from "./chat/chat-sheet";
import { Avatar, Flourish, Wordmark } from "./kit";
import { LaptopLost } from "./laptop-lost";
import { usePickNews } from "./pick/state";
import { Settings } from "./settings";
import { signedInUntil, useSignIn } from "./signed-in";
import { Dock } from "./table/dock";
import { useJustPut, useNowPlaying } from "./table/now-playing";
import { Ribbon } from "./table/ribbon";
import { AtTheTable, RejoinCard } from "./tutorial/at-the-table";
import { useLeft, usePlayingNow } from "./tutorial/state";

const tabs = [
  { href: "/library", label: "Library", icon: Library },
  { href: "/pick", label: "Pick", icon: Dices },
  { href: "/chats", label: "Chats", icon: MessagesSquare },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { me, toast } = useSignIn();
  const current = tabs.find((tab) => path.startsWith(tab.href));
  const [settings, setSettings] = useState(false);

  usePickNews();
  const table = useNowPlaying();
  const justPut = useJustPut(table);
  const playing = usePlayingNow();
  const left = useLeft();
  /** A card above the ribbon takes this phone back into the Tutorial. */
  const rejoin = !!playing && left === playing.id;

  // A page under a tab (a Game's) brings its own header, with the way back.
  const under = path.split("/").length > 2 && !path.endsWith("/add");

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-1 border-r border-line px-5 py-8 lg:flex">
        <Wordmark size={26} />
        <div className="mb-6">
          <Flourish />
        </div>
        <nav aria-label="Tabs" className="flex flex-col gap-1">
          {tabs.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={current?.href === href ? "page" : undefined}
              className="flex min-h-12 items-center gap-3 rounded-md px-3 font-sc text-[17px] tracking-wide text-muted aria-[current=page]:bg-bg-2 aria-[current=page]:text-gold aria-[current=page]:ring-1 aria-[current=page]:ring-line"
            >
              <Icon size={22} strokeWidth={1.6} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSettings(true)}
          className="mt-auto flex min-h-12 items-center gap-3 rounded-md px-3 font-sc text-[17px] tracking-wide text-muted"
        >
          <Settings2 size={22} strokeWidth={1.6} aria-hidden />
          Settings
        </button>
        <div className="mt-2 flex items-center gap-3 border-t border-line pt-4">
          <Avatar {...me.member} />
          <div className="min-w-0 font-sans text-sm">
            <div className="truncate">{me.member.name}</div>
            <div className="text-xs text-muted">Signed in until {signedInUntil(me)}</div>
          </div>
        </div>
      </aside>

      <div className={`min-w-0 flex-1 lg:pb-16 ${rejoin ? "pb-[calc(env(safe-area-inset-bottom)+248px)]" : table ? "pb-[calc(env(safe-area-inset-bottom)+168px)]" : "pb-[calc(env(safe-area-inset-bottom)+96px)]"}`}>
        {!under && (
          <header className="sticky top-0 z-20 flex h-[calc(env(safe-area-inset-top)+56px)] items-end justify-between border-b border-line bg-bg/90 px-4 pb-1.5 backdrop-blur lg:hidden">
            {path === "/members" ? (
              <>
                <Link href="/library" className="-ml-2 flex h-11 items-center gap-0.5 pr-2 font-sc text-[16px] text-gold">
                  <ChevronLeft size={22} aria-hidden /> Library
                </Link>
                <span className="min-w-0 flex-1 truncate pr-12 pb-1.5 text-center font-sc text-[20px] font-bold tracking-wide">Members &amp; PINs</span>
              </>
            ) : (
              <>
                <span className="pb-1.5 font-sc text-[21px] font-bold tracking-wide">{current?.label}</span>
                <button type="button" onClick={() => setSettings(true)} aria-label={`Settings (signed in as ${me.member.name})`} className="grid h-11 w-11 place-items-center">
                  <Avatar {...me.member} size={32} />
                </button>
              </>
            )}
          </header>
        )}
        <LaptopLost atTop={under} />
        {path === "/members" && (
          <Link href="/library" className="hidden items-center gap-1 px-8 pt-8 font-sc text-[16px] text-muted lg:inline-flex">
            <ChevronLeft size={17} aria-hidden /> Library
          </Link>
        )}
        <main className={`mx-auto max-w-5xl px-4 pt-5 lg:px-8 ${path === "/members" ? "lg:pt-4" : "lg:pt-10"}`}>{children}</main>
      </div>

      <Suspense>
        <Dock table={table ?? null} fresh={justPut} />
        <ChatSheet />
      </Suspense>
      <AtTheTable />

      {/* Above the tabs on a phone: what is on the table, and over it anything said. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+56px)] z-40 lg:bottom-6">
        <div className="mb-3 flex justify-center px-4 lg:mb-0" role="status">
          <AnimatePresence>
            {toast && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-full border border-line bg-bg-2 px-4 py-2 font-sans text-[14px]">
                <Check size={15} className="mr-1.5 inline text-gold" aria-hidden />
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <RejoinCard />
        {table && (
          <div className="lg:hidden">
            <Ribbon table={table} fresh={justPut} />
          </div>
        )}
      </div>

      <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-bg-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={current?.href === href ? "page" : undefined}
            className="flex h-14 flex-col items-center justify-center gap-0.5 font-sc text-[13px] tracking-wide text-muted aria-[current=page]:text-gold"
          >
            <Icon size={22} strokeWidth={1.6} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </div>
  );
}
