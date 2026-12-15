"use client";
// PROTOTYPE — mounts one Rules option (#81) inside the chosen navigation (#80, option 4), with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Contents";
import { Option2, name2 } from "./Option2Index";
import { Option3, name3 } from "./Option3Folio";
import { Option4, name4 } from "./Option4Mix";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
  { key: "4", label: name4 },
];
const screens = [
  { key: "rules", label: "1 · Root's Rules section" },
  { key: "search", label: "2 · Searching “ambush”" },
  { key: "rule", label: "3 · Reading 4.3.3 with its page" },
  { key: "cite", label: "4 · Opened from a Chat citation" },
  { key: "none", label: "5 · A search with no Rule" },
  { key: "sts", label: "6 · Slay the Spire (no numbers)" },
];

export function RulesPrototype() {
  const p = useSearchParams();
  const option = p.get("option") ?? "1";
  const screen = p.get("screen") ?? "rules";
  const theme = p.get("theme") ?? "dark";
  const O = option === "2" ? Option2 : option === "3" ? Option3 : option === "4" ? Option4 : Option1;
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir="A" data-theme={theme} key={option + screen + theme}>
        <O screen={screen} />
      </div>
      <PrototypeSwitcher variants={options} screens={screens} variantParam="option" screenParam="screen" top />
    </MotionConfig>
  );
}
