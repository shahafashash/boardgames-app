"use client";
// PROTOTYPE — floating switcher for throwaway UI variants. Not part of any design being evaluated.
import { useEffect, useCallback, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

type Option = { key: string; label: string };

export function PrototypeSwitcher({
  variants,
  screens,
  screenParam = "screen",
  variantParam = "variant",
  toggles = [],
  top = false,
  defaultTheme = "dark",
}: {
  variants: Option[];
  screens: Option[];
  screenParam?: string;
  variantParam?: string;
  toggles?: { key: string; values: Option[]; when?: (screen: string) => boolean }[];
  top?: boolean;
  defaultTheme?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const variant = params.get(variantParam) ?? variants[0].key;
  const screen = params.get(screenParam) ?? screens[0].key;
  const theme = params.get("theme") ?? defaultTheme;
  const [open, setOpen] = useState(true);

  const set = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(params.toString());
      Object.entries(patch).forEach(([k, v]) => next.set(k, v));
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const cycle = useCallback(
    (dir: 1 | -1) => {
      const i = variants.findIndex((v) => v.key === variant);
      set({ [variantParam]: variants[(i + dir + variants.length) % variants.length].key });
    },
    [variant, variants, set, variantParam],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") cycle(-1);
      if (e.key === "ArrowRight") cycle(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cycle]);

  if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SHOW_PROTOTYPE) return null;
  if (params.get("shot")) return null;

  const current = variants.find((v) => v.key === variant);
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed right-3 z-[100] h-11 rounded-full bg-[#111]/95 px-4 text-[13px] font-semibold text-white ring-1 ring-white/25 shadow-lg"
        style={{ ...(top ? { top: "calc(env(safe-area-inset-top) + 64px)" } : { bottom: "calc(env(safe-area-inset-bottom) + 84px)" }), fontFamily: "system-ui, sans-serif" }}
      >
        {current?.key} · options
      </button>
    );
  const btn =
    "h-9 min-w-9 px-2 sm:px-2.5 rounded-full text-[13px] font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white";
  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[100] flex flex-nowrap items-center justify-center gap-0.5 sm:gap-1 rounded-full bg-[#111]/95 text-white px-2 py-1.5 shadow-[0_8px_30px_rgba(0,0,0,.45)] ring-1 ring-white/20 backdrop-blur max-w-[calc(100vw-16px)]"
      style={{ ...(top ? { top: "calc(env(safe-area-inset-top) + 64px)" } : { bottom: "calc(env(safe-area-inset-bottom) + 84px)" }), fontFamily: "system-ui, sans-serif" }}
      aria-label="Prototype switcher"
    >
      <button className={btn} onClick={() => cycle(-1)} aria-label="Previous direction">←</button>
      <span className="px-1 text-[13px] font-semibold whitespace-nowrap">
        {current?.key}<span className="hidden sm:inline"> · {current?.label}</span>
      </span>
      <button className={btn} onClick={() => cycle(1)} aria-label="Next direction">→</button>
      <span className="mx-0.5 h-5 w-px bg-white/25" />
      {screens.length > 3 ? (
        <select
          aria-label="State"
          value={screen}
          onChange={(e) => set({ [screenParam]: e.target.value })}
          className="h-9 rounded-full bg-white px-2 text-[13px] font-medium text-black"
        >
          {screens.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      ) : screens.map((s) => (
        <button
          key={s.key}
          className={`${btn} ${s.key === screen ? "bg-white text-black hover:bg-white" : ""}`}
          onClick={() => set({ [screenParam]: s.key })}
        >
          {s.label}
        </button>
      ))}
      {toggles.filter((g) => !g.when || g.when(screen)).map((g) => {
        const cur = params.get(g.key) ?? g.values[0].key;
        const i = g.values.findIndex((v) => v.key === cur);
        const next = g.values[(i + 1) % g.values.length];
        return (
          <button key={g.key} className={`${btn} bg-white/10 whitespace-nowrap shrink-0 text-[12px]`} onClick={() => set({ [g.key]: next.key })}>
            {g.values[i]?.label ?? cur}
          </button>
        );
      })}
      <span className="mx-0.5 h-5 w-px bg-white/25" />
      <button className={btn} onClick={() => set({ theme: theme === "dark" ? "light" : "dark" })}>
        {theme === "dark" ? "☾" : "☀"}<span className="hidden sm:inline">{theme === "dark" ? " Dark" : " Light"}</span>
      </button>
      <button className={btn} onClick={() => setOpen(false)} aria-label="Hide switcher">✕</button>
    </div>
  );
}
