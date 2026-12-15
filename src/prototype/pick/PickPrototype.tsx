"use client";
// PROTOTYPE — mounts one Pick option (#82) inside the chosen navigation (#80), with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Steps";
import { Option2, name2 } from "./Option2Table";
import { Option3, name3 } from "./Option3Scroll";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
];
const screens = [
  { key: "start", label: "1 · Starting: how many are playing" },
  { key: "filters", label: "2 · Filters" },
  { key: "join", label: "3 · Dan's phone: a Pick is open" },
  { key: "shortlist", label: "4 · Nominating" },
  { key: "way", label: "5 · Choosing the way" },
  { key: "wheel", label: "6 · The Wheel (tap Spin)" },
  { key: "ranked", label: "7 · Ranked Vote: your top 3" },
  { key: "unranked", label: "8 · Unranked Vote" },
  { key: "locked", label: "9 · Locked; Maya can Show results" },
  { key: "waiting", label: "10 · Dan's phone: locked, waiting" },
  { key: "results", label: "11 · Results: a tie" },
  { key: "tie", label: "12 · Tie-break spin" },
  { key: "winner", label: "13 · The winner goes on the table" },
];

export function PickPrototype() {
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
