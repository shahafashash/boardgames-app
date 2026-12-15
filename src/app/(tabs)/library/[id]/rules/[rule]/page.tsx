"use client";
import { Suspense } from "react";
import { OneGame } from "@/ui/library/one-game";
import { RuleScreen } from "@/ui/rules/rule-screen";

export default function Page() {
  return (
    <Suspense>
      <OneGame>{(game) => <RuleScreen game={game} />}</OneGame>
    </Suspense>
  );
}
