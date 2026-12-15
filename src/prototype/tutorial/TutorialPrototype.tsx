"use client";
// PROTOTYPE — mounts one Tutorial option (#83) inside the chosen navigation (#80, option 4), with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Lessons";
import { Option2, name2 } from "./Option2Script";
import { Option3, name3 } from "./Option3PlayAlong";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
];
const screens = [
  { key: "learn", label: "1 · Slay the Spire's Learn section" },
  { key: "building", label: "2 · Still being written" },
  { key: "step", label: "3 · A step of setting up" },
  { key: "try", label: "4 · Doing it at the table" },
  { key: "sketch", label: "5 · The round as a Sketch" },
  { key: "check", label: "6 · A check question" },
  { key: "later", label: "7 · After the first round (Play along)" },
];

export function TutorialPrototype() {
  const p = useSearchParams();
  const option = p.get("option") ?? "1";
  let screen = p.get("screen") ?? "learn";
  if (screen === "later" && option !== "3") screen = "learn";
  const theme = p.get("theme") ?? "dark";
  const O = option === "2" ? Option2 : option === "3" ? Option3 : Option1;
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir="A" data-theme={theme} key={option + screen + theme}>
        <O screen={screen} />
      </div>
      <PrototypeSwitcher variants={options} screens={screens} variantParam="option" screenParam="screen" top />
    </MotionConfig>
  );
}
