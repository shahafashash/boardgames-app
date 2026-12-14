// PROTOTYPE route for "Which visual direction does the app take?" (#77).
// Three directions × three screens × light/dark, switchable via ?variant=A|B|C&screen=library|game|chat&theme=dark|light.
import { Suspense } from "react";
import { VisualDirection } from "@/prototype/visual-direction/VisualDirection";

export default function Page() {
  return (
    <Suspense>
      <VisualDirection />
    </Suspense>
  );
}
