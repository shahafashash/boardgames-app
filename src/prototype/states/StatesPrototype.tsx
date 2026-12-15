"use client";
// PROTOTYPE — voice, empty, waiting and error states (#85), one design each, with the floating switcher (screens only).
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Screen, screens } from "./Screens";

export function StatesPrototype() {
  const p = useSearchParams();
  const screen = p.get("screen") ?? "voice";
  const theme = p.get("theme") ?? "light";
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir="A" data-theme={theme} key={screen + theme}>
        <Screen screen={screen} />
      </div>
      <PrototypeSwitcher variants={[{ key: "1", label: "Voice and states" }]} screens={screens} variantParam="option" screenParam="screen" top defaultTheme="light" />
    </MotionConfig>
  );
}
