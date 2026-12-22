"use client";
// About: the stat block, what any Member can change, and at the bottom, apart, removing the Game.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Layers, Pencil } from "lucide-react";
import type { ChatSummary } from "@/shared/chats";
import type { Game } from "@/shared/library";
import type { Tutorial } from "@/shared/tutorials";
import { useLive } from "../live";
import { AddDocumentCard, Documents } from "../rules/about-documents";
import { useDocuments } from "../rules/documents";
import { useNowPlaying } from "../table/now-playing";
import { note, saysLine, shortName } from "./expansion-text";
import { MODE_LABEL, NOT_SET, playersText, timeText } from "./games";
import { RemoveFromLibrary } from "./remove";

const taperRule = <div className="my-2 h-[3px] bg-linear-to-r from-blood to-transparent" />;

function StatBlock({ game }: { game: Game }) {
  const players = note(game, "players");
  const best = note(game, "bestWith");
  const bestWith = game.bestWith ?? NOT_SET;
  // Each row is the Game alone, then what Expansions change about it.
  const rows: [term: string, value: string, noted: string][] = [
    ["Players", playersText(game), players || best ? `${players}, best ${bestWith}${best}` : ` (best ${bestWith})`],
    ["Time", timeText(game) ?? NOT_SET, note(game, "time")],
    ["Modes", game.modes.map((mode) => MODE_LABEL[mode]).join(", ") || NOT_SET, note(game, "modes")],
  ];
  return (
    <div className="grain rounded-sm bg-page p-4 text-page-ink shadow-[0_10px_30px_rgba(0,0,0,.35)]">
      <div className="break-words font-sc text-[24px] font-bold leading-none text-[#8f241c]">{game.name}</div>
      {taperRule}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-sans text-[15px]">
        {rows.map(([term, value, noted]) => (
          // A row with a note takes the whole width, so it doesn't break into a narrow column.
          <div key={term} className={noted.includes(" with ") ? "col-span-2" : undefined}>
            <dt className="inline font-bold text-[#8f241c]">{term} </dt>
            <dd className="inline">
              {value}
              {noted}
            </dd>
          </div>
        ))}
      </dl>
      {game.expansions.length > 0 && (
        <>
          {taperRule}
          <p className="font-sans text-[15px]">
            <b className="text-[#8f241c]">Expansions </b>
            {game.expansions.map((expansion) => shortName(expansion.name, game.name)).join(" · ")}
          </p>
        </>
      )}
    </div>
  );
}

function Change({ href, icon, title, sub }: { href: string; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 rounded-lg border border-line bg-bg-2 px-3.5 py-2.5 hover:border-gold/60">
      <span className="text-gold" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-sc text-[16px] font-bold">{title}</span>
        <span className="block font-sans text-[13px] text-muted">{sub}</span>
      </span>
      <ChevronRight size={18} className="text-muted lg:hidden" aria-hidden />
    </Link>
  );
}

/** Each Expansion by its full name with what it says it changes; tapping one edits it. */
function Expansions({ game }: { game: Game }) {
  return (
    <section>
      <h2 className="font-sc text-[19px] tracking-wide text-gold">Expansions</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {game.expansions.map((expansion) => (
          <li key={expansion.id}>
            <Link href={`/library/${game.id}/expansions/${expansion.id}`} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block break-words font-serif text-[17px] font-bold leading-snug">{expansion.name}</span>
                <span className="block font-sans text-[13px] text-muted">{saysLine(expansion) || "changes nothing"}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function About({ game }: { game: Game }) {
  const documents = useDocuments(game.id) ?? [];
  return (
    <div className="space-y-6">
      <StatBlock game={game} />
      {game.expansions.length > 0 && <Expansions game={game} />}
      <Documents documents={documents} expansions={game.expansions} />
      <section>
        <h2 className="font-sc text-[19px] tracking-wide text-gold">Change {game.name}</h2>
        <ul className="mt-2 grid gap-2 lg:grid-cols-3">
          <li>
            <Change href={`/library/${game.id}/edit`} icon={<Pencil size={18} />} title="Edit details" sub="Players, time, Modes" />
          </li>
          <li>
            <Change href={`/library/${game.id}/expansions/add`} icon={<Layers size={18} />} title="Add an Expansion" sub="From the list, or typed in" />
          </li>
          <li>
            <AddDocumentCard gameId={game.id} />
          </li>
        </ul>
        <p className="mt-2 font-sans text-[13px] text-muted">Any Member can change any Game.</p>
      </section>
      <RemoveGame game={game} documents={documents.map((document) => document.name)} />
    </div>
  );
}

function RemoveGame({ game, documents }: { game: Game; documents: string[] }) {
  const router = useRouter();
  const onTable = useNowPlaying()?.game.id === game.id;
  const chats = useLive<ChatSummary[]>(`chats:${game.id}`) ?? [];
  const asked = chats.reduce((sum, chat) => sum + chat.questions, 0);
  // What goes with it.
  const tutorial = useLive<Tutorial | null>(`tutorial:${game.id}`);
  const goesWith = ["Its details: players, time and Modes", ...game.expansions.map((expansion) => `The Expansion ${expansion.name}`)];
  if (documents.length > 0) goesWith.push(`Its Rulebook: ${documents.join(", ")}`);
  if (tutorial) goesWith.push("Its Tutorial");
  if (chats.length > 0) goesWith.push(`Its Chats: ${chats.length === 1 ? "1 Chat" : `${chats.length} Chats`}, ${asked === 1 ? "1 Question" : `${asked} Questions`}`);
  if (onTable) goesWith.push("Its place on the table, which is cleared for everyone");
  return <RemoveFromLibrary name={game.name} path="/api/games/remove" id={game.id} goesWith={goesWith} onRemoved={() => router.replace("/library")} />;
}
