// PROTOTYPE route for "How does the app speak, and what do its empty, waiting and error states show?" (#85). Throwaway.
// ?screen=… (see screens in src/prototype/states/Screens.tsx) &theme=light|dark
import { Suspense } from "react";
import { StatesPrototype } from "@/prototype/states/StatesPrototype";

export default function Page() {
  return (
    <Suspense>
      <StatesPrototype />
    </Suspense>
  );
}
