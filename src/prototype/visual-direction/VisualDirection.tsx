"use client";
// PROTOTYPE — mounts the chosen direction and the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { VariantA, nameA } from "./VariantA";
import { VariantB, nameB } from "./VariantB";
import { VariantC, nameC } from "./VariantC";

const variants = [
  { key: "A", label: nameA },
  { key: "B", label: nameB },
  { key: "C", label: nameC },
];
const screens = [
  { key: "library", label: "Library" },
  { key: "game", label: "Root" },
  { key: "chat", label: "Chat" },
];

export function VisualDirection() {
  const p = useSearchParams();
  const variant = p.get("variant") ?? "A";
  const screen = p.get("screen") ?? "library";
  const theme = p.get("theme") ?? "dark";
  const V = variant === "B" ? VariantB : variant === "C" ? VariantC : VariantA;
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir={variant} data-theme={theme} key={variant + screen + theme}>
        <V screen={screen} />
      </div>
      <PrototypeSwitcher variants={variants} screens={screens} />
    </MotionConfig>
  );
}
