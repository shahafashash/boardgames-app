"use client";
// PROTOTYPE — mounts one Chat option in Candlelit Tome (data-dir="A") with the floating switcher.
import { useSearchParams } from "next/navigation";
import { MotionConfig } from "motion/react";
import { PrototypeSwitcher } from "../PrototypeSwitcher";
import { Option1, name1 } from "./Option1Chronicle";
import { Option2, name2 } from "./Option2Deck";
import { Option3, name3 } from "./Option3Chapters";

const options = [
  { key: "1", label: name1 },
  { key: "2", label: name2 },
  { key: "3", label: name3 },
];
const states = [
  { key: "start", label: "1 · New Chat" },
  { key: "typing", label: "2 · Typing a repeat" },
  { key: "nudge", label: "3 · Another Game" },
  { key: "wait", label: "4 · The 30 s wait" },
  { key: "chat", label: "5 · A long Chat" },
  { key: "saved", label: "6 · Reopened Chat" },
  { key: "answers", label: "7 · Every kind of answer" },
];

export function ChatPrototype() {
  const p = useSearchParams();
  const option = p.get("option") ?? "1";
  const state = p.get("state") ?? "chat";
  const theme = p.get("theme") ?? "dark";
  const O = option === "2" ? Option2 : option === "3" ? Option3 : Option1;
  return (
    <MotionConfig reducedMotion="user">
      <div data-dir="A" data-theme={theme} key={option + state + theme + (p.get("order") ?? "")}>
        <O state={state} />
      </div>
      <PrototypeSwitcher
        variants={options}
        screens={states}
        variantParam="option"
        screenParam="state"
        top
        toggles={[{ key: "order", values: [{ key: "early", label: "Early" }, { key: "late", label: "Late" }], when: (s) => s === "wait" }]}
      />
    </MotionConfig>
  );
}
