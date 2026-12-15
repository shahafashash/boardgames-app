"use client";
import { useState } from "react";

/** The look saved on this device: "vellum" (default), "candlelit" or "device". */
export type Look = "vellum" | "candlelit" | "device";
export const LOOK_KEY = "look";

// Runs while the page is parsed, so the saved look is there from the first paint. It stays on to
// follow the device, and a change made in another tab.
const script = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){try{var l=localStorage.getItem("${LOOK_KEY}");if(l==="candlelit"||l==="device"&&m.matches)document.documentElement.dataset.theme="candlelit";else delete document.documentElement.dataset.theme}catch(e){}}a();m.addEventListener("change",a);addEventListener("storage",a);window.applyLook=a})()`;

export function ApplyLook() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}

const saved = (): Look => {
  const look = localStorage.getItem(LOOK_KEY);
  return look === "candlelit" || look === "device" ? look : "vellum";
};

/** This device's look, and a way to change it. Only for screens drawn in the browser. */
export function useLook() {
  const [look, setLook] = useState(saved);
  return [
    look,
    (next: Look) => {
      localStorage.setItem(LOOK_KEY, next);
      (window as Window & { applyLook?: () => void }).applyLook?.();
      setLook(next);
    },
  ] as const;
}
