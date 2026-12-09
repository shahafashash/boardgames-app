"use client";

// A Game's Rulebook (see RulebookScreen).

import { useParams } from "next/navigation";
import { RulebookScreen } from "@/client/RulebookScreen";

export default function GameRulebookPage() {
  const { id } = useParams<{ id: string }>();
  return <RulebookScreen api={`/api/games/${id}`} back={`/library/${id}`} title="Rulebook" />;
}
