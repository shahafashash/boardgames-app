"use client";
// A page about the one Game in the address.
import Link from "next/link";
import { useParams } from "next/navigation";
import type { Game } from "@/shared/library";
import { bigButton, Empty } from "../kit";
import { EmptyShelf } from "../plates";
import { BackHeader } from "./back-header";
import { useGames } from "./games";
import { Loading, Unreachable } from "./waiting";

export function OneGame({ children }: { children: (game: Game, games: Game[]) => React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { games, load } = useGames();
  if (!games) return <Loading />;
  if (games === "unreachable") return <Unreachable again={load} />;
  const game = games.find((one) => String(one.id) === id);
  if (game) return children(game, games);
  return (
    <>
      <BackHeader title="Library" />
      <Empty
        plate={<EmptyShelf />}
        title="Not in the Library"
        action={
          <Link href="/library" className={bigButton}>
            Back to the Library
          </Link>
        }
      >
        This Game has been removed.
      </Empty>
    </>
  );
}
