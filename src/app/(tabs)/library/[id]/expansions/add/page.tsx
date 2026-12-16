"use client";
import { AddExpansion } from "@/ui/library/add-expansion";
import { OneGame } from "@/ui/library/one-game";

export default function Page() {
  return <OneGame>{(game) => <AddExpansion game={game} />}</OneGame>;
}
