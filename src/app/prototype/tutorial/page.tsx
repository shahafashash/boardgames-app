// PROTOTYPE route for "What is a Tutorial, and how does the model build one from a Rulebook?" (#83). Throwaway.
// ?option=1|2|3&screen=learn|building|step|try|sketch|check|later&theme=dark|light
import { Suspense } from "react";
import { TutorialPrototype } from "@/prototype/tutorial/TutorialPrototype";

export default function Page() {
  return (
    <Suspense>
      <TutorialPrototype />
    </Suspense>
  );
}
