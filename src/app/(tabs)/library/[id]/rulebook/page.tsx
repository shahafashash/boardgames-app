"use client";
import { Suspense } from "react";
import { OneGame } from "@/ui/library/one-game";
import { RulebookFlow } from "@/ui/rules/rulebook-flow";

export default function Page() {
  return (
    <Suspense>
      <OneGame>{(game) => <RulebookFlow game={game} />}</OneGame>
    </Suspense>
  );
}
