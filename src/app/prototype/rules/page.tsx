// PROTOTYPE route for "How are a Game's Rules browsed and searched?" (#81). Throwaway.
// ?option=1|2|3&screen=rules|search|rule|cite|none|sts&theme=dark|light
import { Suspense } from "react";
import { RulesPrototype } from "@/prototype/rules/RulesPrototype";

export default function Page() {
  return (
    <Suspense>
      <RulesPrototype />
    </Suspense>
  );
}
