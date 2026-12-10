"use client";

// Asking a new Question: it starts a new Thread (see ThreadScreen).

import { useParams } from "next/navigation";
import { ThreadScreen } from "@/client/ThreadScreen";

export default function AskPage() {
  const { id } = useParams<{ id: string }>();
  return <ThreadScreen key="new" gameId={id} />;
}
