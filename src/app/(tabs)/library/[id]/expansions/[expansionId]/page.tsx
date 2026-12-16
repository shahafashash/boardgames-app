"use client";
import { useParams } from "next/navigation";
import { EditExpansion } from "@/ui/library/edit-expansion";
import { OneGame } from "@/ui/library/one-game";

export default function Page() {
  const { expansionId } = useParams<{ expansionId: string }>();
  return <OneGame>{(game) => <EditExpansion game={game} id={expansionId} />}</OneGame>;
}
