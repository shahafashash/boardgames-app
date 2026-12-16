"use client";
// The Library tab: a ledger on a phone, a table on a laptop.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, ScrollText, Search } from "lucide-react";
import { find, loosen, NOTHING, type Found, type Wanted } from "@/shared/find";
import { bigButton, Empty, PageTitle } from "../kit";
import { EmptyShelf } from "../plates";
import { GameMenu, OnTableMark } from "../table/game-menu";
import { Crest } from "./crest";
import { countLine, needsLine, unsureLine } from "./filter-text";
import { FilterChips } from "./filters";
import { MODE_LABEL, NOT_SET, playersText, statsLine, timeText, useGames, weightText } from "./games";
import { NoMatch } from "./no-match";
import { useRulebookGames } from "./rulebooks";
import { sorted, type Column, type Order } from "./sorting";
import { Loading, Unreachable } from "./waiting";

const addButton = "flex shrink-0 items-center gap-1.5 rounded-md border border-dashed border-gold font-sc text-[16px] text-gold";

// Going to a Game and back leaves the list as it was.
let kept: { wanted: Wanted; order: Order } = { wanted: NOTHING, order: { by: "name", down: false } };

export function Library() {
  const { games, load } = useGames();
  const rulebooks = useRulebookGames();
  const [{ wanted, order }, setView] = useState(kept);
  const show = (changes: Partial<typeof kept>) => setView((view) => (kept = { ...view, ...changes }));
  const change = (changes: Partial<Wanted>) => show({ wanted: { ...kept.wanted, ...changes } });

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

  if (!rulebooks) return <Loading />;

  const shown = find(games, wanted, rulebooks);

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
            placeholder={`Search ${games.length} ${games.length === 1 ? "Game" : "Games"}`}
            value={wanted.name}
            onChange={(event) => change({ name: event.target.value })}
            className="min-w-0 flex-1 bg-transparent font-serif text-[18px] outline-none placeholder:text-muted"
          />
        </label>
        <Link href="/library/add" aria-label="Add a Game" className={`${addButton} h-12 px-3.5 lg:hidden`}>
          <Plus size={18} aria-hidden /> Add
        </Link>
      </div>
      <FilterChips wanted={wanted} change={change} count={(draft) => find(games, draft, rulebooks).length} />
      {shown.length === 0 ? (
        <NoMatch
          wanted={wanted}
          nameFound={games.some((game) => game.name.toLowerCase().includes(wanted.name.trim().toLowerCase()))}
          options={loosen(games, wanted, rulebooks)}
          change={change}
        />
      ) : (
        <>
          <p role="status" className="mt-4 font-serif text-[16px] italic text-muted">
            {countLine(wanted, shown.length, games.length)}
          </p>
          <Ledger found={shown} rulebooks={rulebooks} />
          <Table found={sorted(shown, order, rulebooks)} rulebooks={rulebooks} order={order} sort={(order) => show({ order })} />
        </>
      )}
    </>
  );
}

/** Why a Game is shown: the Expansions it needs, and what nobody has said about it. */
function Why({ found }: { found: Found }) {
  const needs = needsLine(found.game, found);
  const unsure = unsureLine(found);
  return (
    <>
      {needs && <span className="block font-sans text-[13px] text-gold">{needs}</span>}
      {unsure && <span className="block font-serif text-[13px] italic text-muted">{unsure}</span>}
    </>
  );
}

function Ledger({ found, rulebooks }: { found: Found[]; rulebooks: ReadonlySet<number> }) {
  return (
    <ul className="mt-2 divide-y divide-line border-y border-line lg:hidden">
      {found.map(({ game, ...why }) => (
        <li key={game.id} className="flex items-center gap-1">
          <Link href={`/library/${game.id}`} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2">
            <Crest game={game} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block break-words font-serif text-[19px] font-bold leading-tight">
                {game.name}
                <OnTableMark gameId={game.id} />
              </span>
              <span className="block font-sans text-[13px] text-muted">
                {statsLine(game)}
                {rulebooks.has(game.id) && " · Rulebook"}
              </span>
              <Why found={{ game, ...why }} />
            </span>
          </Link>
          <GameMenu game={game} />
        </li>
      ))}
    </ul>
  );
}

const orNotSet = (text: string | null) => text ?? <span className="text-muted">{NOT_SET}</span>;

/** Which columns there is room for: the table goes by its own width, which the dock takes from. */
const ROOM = { rules: "hidden @xl:table-cell", modes: "hidden @3xl:table-cell" };

const COLUMNS: { by: Column; title: string; room?: string }[] = [
  { by: "name", title: "Game" },
  { by: "players", title: "Players" },
  { by: "time", title: "Time" },
  { by: "weight", title: "Weight" },
  { by: "modes", title: "Modes", room: ROOM.modes },
  { by: "rules", title: "Rules", room: ROOM.rules },
];

type TableProps = { found: Found[]; rulebooks: ReadonlySet<number>; order: Order; sort: (order: Order) => void };

function Table({ found, rulebooks, order, sort }: TableProps) {
  const router = useRouter();
  return (
    <div className="@container mt-2 hidden lg:block">
      <table className="w-full border-collapse font-sans text-[15px]">
        <thead>
          <tr className="border-b border-line text-left font-sc text-[14px] tracking-wider text-muted">
            {COLUMNS.map(({ by, title, room = "" }) => {
              const Arrow = order.by !== by ? ArrowUpDown : order.down ? ArrowDown : ArrowUp;
              return (
                <th
                  key={by}
                  aria-sort={order.by !== by ? undefined : order.down ? "descending" : "ascending"}
                  className={`pr-2 font-normal first:pl-2 @xl:pr-4 ${room}`}
                >
                  <button type="button" onClick={() => sort({ by, down: order.by === by && !order.down })} className="flex min-h-11 items-center gap-1">
                    {title} <Arrow size={13} aria-hidden className={order.by === by ? "text-gold" : "hidden opacity-50 @xl:block"} />
                  </button>
                </th>
              );
            })}
            <th />
          </tr>
        </thead>
        <tbody>
          {found.map(({ game, ...why }) => (
            <tr key={game.id} onClick={() => router.push(`/library/${game.id}`)} className="cursor-pointer border-b border-line hover:bg-bg-2 [&>td]:pr-2 @xl:[&>td]:pr-4">
              <td className="py-2.5 pl-2">
                <Link href={`/library/${game.id}`} onClick={(event) => event.stopPropagation()} className="flex items-center gap-3">
                  <Crest game={game} size={30} />
                  <span>
                    <span className="block font-serif text-[18px] font-bold leading-tight">
                      {game.name}
                      <OnTableMark gameId={game.id} />
                      {rulebooks.has(game.id) && <ScrollText size={15} className="ml-1.5 inline text-gold @xl:hidden" aria-label="Has a Rulebook" />}
                    </span>
                    <Why found={{ game, ...why }} />
                  </span>
                </Link>
              </td>
              <td className="whitespace-nowrap">{playersText(game)}</td>
              <td className="whitespace-nowrap">{orNotSet(timeText(game))}</td>
              <td className="whitespace-nowrap">{orNotSet(weightText(game))}</td>
              <td className={ROOM.modes}>{orNotSet(game.modes.map((mode) => MODE_LABEL[mode]).join(", ") || null)}</td>
              <td className={ROOM.rules}>{rulebooks.has(game.id) ? <ScrollText size={17} className="text-gold" aria-label="Has a Rulebook" /> : <span className="text-muted">—</span>}</td>
              <td className="w-11">
                <GameMenu game={game} beside />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
