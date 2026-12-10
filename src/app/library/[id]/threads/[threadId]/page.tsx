"use client";

// One of a Game's Threads, to read or continue with a follow-up (see ThreadScreen).

import { useParams } from "next/navigation";
import { ThreadScreen } from "@/client/ThreadScreen";

export default function ThreadPage() {
  const { id, threadId } = useParams<{ id: string; threadId: string }>();
  return <ThreadScreen key={threadId} gameId={id} threadId={Number(threadId)} />;
}
