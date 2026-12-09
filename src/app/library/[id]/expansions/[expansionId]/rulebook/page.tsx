"use client";

// An Expansion's own Rulebook (see RulebookScreen).

import { useParams } from "next/navigation";
import { RulebookScreen } from "@/client/RulebookScreen";

export default function ExpansionRulebookPage() {
  const { id, expansionId } = useParams<{ id: string; expansionId: string }>();
  return <RulebookScreen api={`/api/expansions/${expansionId}`} back={`/library/${id}`} title="Expansion Rulebook" />;
}
