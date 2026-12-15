"use client";

/** The look saved on this device: "vellum" (default), "candlelit" or "device". */
export const LOOK_KEY = "look";

// Runs while the page is parsed, so the saved look is there from the first paint.
const script = `try{var l=localStorage.getItem("${LOOK_KEY}");if(l==="candlelit"||l==="device"&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="candlelit"}catch(e){}`;

export function ApplyLook() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
