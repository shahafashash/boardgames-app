// PROTOTYPE route for "How does a Pick look on every phone?" (#82). Throwaway.
// ?option=1|2|3&screen=start|filters|join|shortlist|way|wheel|ranked|unranked|locked|waiting|results|tie|winner&theme=dark|light
import { Suspense } from "react";
import { PickPrototype } from "@/prototype/pick/PickPrototype";

export default function Page() {
  return (
    <Suspense>
      <PickPrototype />
    </Suspense>
  );
}
