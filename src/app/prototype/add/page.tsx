// PROTOTYPE route for "How are a Game, its Expansions and its Rulebook added?" (#79). Throwaway.
// ?option=1|2|3&screen=start|search|details|expansions|unlisted|expchange|rulebook|import|review&theme=dark|light
import { Suspense } from "react";
import { AddPrototype } from "@/prototype/add/AddPrototype";

export default function Page() {
  return (
    <Suspense>
      <AddPrototype />
    </Suspense>
  );
}
