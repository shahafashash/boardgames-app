"use client";
import { EditGame } from "@/ui/library/edit-game";
import { OneGame } from "@/ui/library/one-game";

export default function Page() {
  return <OneGame>{(game, games) => <EditGame game={game} games={games} />}</OneGame>;
}
