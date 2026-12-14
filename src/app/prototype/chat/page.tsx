// PROTOTYPE route for "How does a Chat look and feel?" (#78). Throwaway.
// ?option=1|2|3&state=start|typing|nudge|wait|chat|saved|answers&theme=dark|light&order=early|late&t=<seconds>
import { Suspense } from "react";
import { ChatPrototype } from "@/prototype/chat/ChatPrototype";

export default function Page() {
  return (
    <Suspense>
      <ChatPrototype />
    </Suspense>
  );
}
