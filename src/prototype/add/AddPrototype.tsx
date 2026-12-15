"use client";
// PROTOTYPE — mounts one "add a Game" option (#79) inside the chosen navigation (#80), with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Steps";
import { Option2, name2 } from "./Option2Sheet";
import { Option3, name3 } from "./Option3Bindery";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
];
const screens = [
  { key: "start", label: "1 · Starting to add" },
  { key: "search", label: "2 · Searching the list for “slay”" },
  { key: "details", label: "3 · Here to Slay's details" },
  { key: "expansions", label: "4 · Its Expansions" },
  { key: "unlisted", label: "5 · Not in the list (Twisted Cryptids)" },
  { key: "expchange", label: "6 · An Expansion for Root" },
  { key: "rulebook", label: "7 · Root's Rulebook documents" },
  { key: "import", label: "8 · Reading the Law of Root" },
  { key: "review", label: "9 · Checking an outline" },
];

export function AddPrototype() {
  const p = useSearchParams();
  const option = p.get("option") ?? "1";
  const screen = p.get("screen") ?? "start";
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
