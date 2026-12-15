"use client";
import { Suspense } from "react";
import { GamePage } from "@/ui/library/game-page";
import { OneGame } from "@/ui/library/one-game";

export default function Page() {
  return (
    <Suspense>
      <OneGame>{(game) => <GamePage game={game} />}</OneGame>
    </Suspense>
  );
}
