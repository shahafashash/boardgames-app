// PROTOTYPE route for "How do the remaining screens look in the chosen style?" (#84). Throwaway.
// ?screen=chats|pick|me|host|members|reset|resetdone|newpin|tutorial|add|about&theme=dark|light
import { Suspense } from "react";
import { RemainingPrototype } from "@/prototype/remaining/RemainingPrototype";

export default function Page() {
  return (
    <Suspense>
      <RemainingPrototype />
    </Suspense>
  );
}
