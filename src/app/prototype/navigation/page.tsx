// PROTOTYPE route for "How is the app navigated, and how do sign-in and the Library look?" (#80). Throwaway.
// ?option=1|2|3&screen=signin|register|home|library|filters|game|playing|chat&theme=dark|light&shot=1
import { Suspense } from "react";
import { NavPrototype } from "@/prototype/navigation/NavPrototype";

export default function Page() {
  return (
    <Suspense>
      <NavPrototype />
    </Suspense>
  );
}
