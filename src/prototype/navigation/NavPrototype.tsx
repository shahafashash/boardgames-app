"use client";
// PROTOTYPE — mounts one navigation option (#80) in Candlelit Tome with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Tabs";
import { Option2, name2 } from "./Option2Table";
import { Option3, name3 } from "./Option3Ribbon";
import { Option4, name4 } from "./Option4Mix";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
  { key: "4", label: name4 },
];
const screens = [
  { key: "signin", label: "1 · Sign in" },
  { key: "register", label: "2 · Join (new Member)" },
  { key: "home", label: "3 · First screen after sign-in" },
  { key: "library", label: "4 · The Library" },
  { key: "filters", label: "5 · Library, filtered to 5 players" },
  { key: "game", label: "6 · A Game's page (Root)" },
  { key: "playing", label: "7 · Setting Now Playing" },
  { key: "chat", label: "8 · A Chat open" },
];
const mixScreens = [
  { key: "signin", label: "1 · Sign in" },
  { key: "register", label: "2 · Join (new Member)" },
  { key: "home", label: "3 · First screen after sign-in" },
  { key: "library", label: "4 · The Library" },
  { key: "filters", label: "5a · Filters, one at a time" },
  { key: "allfilters", label: "5b · Filters, all at once" },
  { key: "game", label: "6 · A Game's page (Root)" },
  { key: "playing", label: "7a · Put Wingspan on the table" },
  { key: "expansions", label: "7b · Change Expansions in play" },
  { key: "chat", label: "8 · A Chat open" },
  { key: "empty", label: "9 · Nothing on the table" },
];

export function NavPrototype() {
  const p = useSearchParams();
  const option = p.get("option") ?? "1";
  const screen = p.get("screen") ?? "home";
  const theme = p.get("theme") ?? "dark";
  const O = option === "2" ? Option2 : option === "3" ? Option3 : option === "4" ? Option4 : Option1;
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir="A" data-theme={theme} key={option + screen + theme}>
        <O screen={screen} />
      </div>
      <PrototypeSwitcher variants={options} screens={option === "4" ? mixScreens : screens} variantParam="option" screenParam="screen" top />
    </MotionConfig>
  );
}
