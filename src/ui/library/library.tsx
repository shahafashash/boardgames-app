"use client";
// The Library tab: a ledger on a phone, a table on a laptop.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import type { Game } from "@/shared/library";
import { bigButton, Empty, PageTitle } from "../kit";
import { EmptyShelf } from "../plates";
import { GameMenu, OnTableMark } from "../table/game-menu";
import { Crest } from "./crest";
import { MODE_LABEL, NOT_SET, playersText, statsLine, timeText, useGames, weightText } from "./games";
import { Loading, Unreachable } from "./waiting";

const addButton = "flex shrink-0 items-center gap-1.5 rounded-md border border-dashed border-gold font-sc text-[16px] text-gold";

export function Library() {
  const { games, load } = useGames();
  const [search, setSearch] = useState("");

  if (!games) return <Loading />;
  if (games === "unreachable") return <Unreachable again={load} />;
  if (games.length === 0)
    return (
      <>
        <PageTitle>The Library</PageTitle>
        <Empty
          plate={<EmptyShelf />}
          title="No Games yet"
          action={
            <Link href="/library/add" className={bigButton}>
              <Plus size={20} aria-hidden /> Add a Game
            </Link>
          }
        >
          Add the Games your group has. Most are in the list already, so it&apos;s a name and a tap.
        </Empty>
      </>
    );

  const wanted = search.trim().toLowerCase();
  const shown = games.filter((game) => game.name.toLowerCase().includes(wanted));
  const count = `${games.length} ${games.length === 1 ? "Game" : "Games"}`;

  return (
    <>
      <div className="hidden items-end justify-between lg:flex">
        <PageTitle>The Library</PageTitle>
        <Link href="/library/add" className={`${addButton} h-11 px-4`}>
          <Plus size={17} aria-hidden /> Add a Game
        </Link>
      </div>
      <div className="flex gap-2 lg:mt-5">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-line bg-bg-2 px-3.5 focus-within:border-gold">
          <Search size={18} className="text-muted" aria-hidden />
          <input
            type="search"
            aria-label="Search the Library"
            placeholder={`Search ${count}`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent font-serif text-[18px] outline-none placeholder:text-muted"
          />
        </label>
        <Link href="/library/add" aria-label="Add a Game" className={`${addButton} h-12 px-3.5 lg:hidden`}>
          <Plus size={18} aria-hidden /> Add
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="mt-6 text-center font-serif text-[18px] text-muted">No Game called “{search.trim()}” in the Library.</p>
      ) : (
        <>
          <p className="mt-4 font-serif text-[16px] italic text-muted">{wanted ? `${shown.length} of ${count}` : `${count}, A to Z`}</p>
          <Ledger games={shown} />
          <Table games={shown} />
        </>
      )}
    </>
  );
}

function Ledger({ games }: { games: Game[] }) {
  return (
    <ul className="mt-2 divide-y divide-line border-y border-line lg:hidden">
      {games.map((game) => (
        <li key={game.id} className="flex items-center gap-1">
          <Link href={`/library/${game.id}`} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2">
            <Crest game={game} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block break-words font-serif text-[19px] font-bold leading-tight">
                {game.name}
                <OnTableMark gameId={game.id} />
              </span>
              <span className="block font-sans text-[13px] text-muted">{statsLine(game)}</span>
            </span>
          </Link>
          <GameMenu game={game} />
        </li>
      ))}
    </ul>
  );
}

const orNotSet = (text: string | null) => text ?? <span className="text-muted">{NOT_SET}</span>;

function Table({ games }: { games: Game[] }) {
  const router = useRouter();
  return (
    <table className="mt-2 hidden w-full border-collapse font-sans text-[15px] lg:table">
      <thead>
        <tr className="border-b border-line text-left font-sc text-[14px] tracking-wider text-muted [&>th]:pr-4 [&>th]:font-normal">
          <th className="py-2 pl-2">Game</th>
          <th>Players</th>
          <th>Time</th>
          <th>Weight</th>
          <th className="hidden 2xl:table-cell">Modes</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {games.map((game) => (
          <tr key={game.id} onClick={() => router.push(`/library/${game.id}`)} className="cursor-pointer border-b border-line hover:bg-bg-2 [&>td]:pr-4">
            <td className="py-2.5 pl-2">
              <Link href={`/library/${game.id}`} onClick={(event) => event.stopPropagation()} className="flex items-center gap-3">
                <Crest game={game} size={30} />
                <span className="font-serif text-[18px] font-bold leading-tight">
                  {game.name}
                  <OnTableMark gameId={game.id} />
                </span>
              </Link>
            </td>
            <td className="whitespace-nowrap">{playersText(game)}</td>
            <td className="whitespace-nowrap">{orNotSet(timeText(game))}</td>
            <td className="whitespace-nowrap">{orNotSet(weightText(game))}</td>
            <td className="hidden 2xl:table-cell">{orNotSet(game.modes.map((mode) => MODE_LABEL[mode]).join(", ") || null)}</td>
            <td className="w-12">
              <GameMenu game={game} beside />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
