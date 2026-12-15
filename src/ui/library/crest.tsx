// A Game's mark: a shield with its initial, on a colour of its own. There are no cover images.
const jewels = ["#5b1f1c", "#1f3a33", "#2b2a52", "#4a3417", "#3b1f40", "#1e3346", "#43321f"];

export function Crest({ game, size = 56 }: { game: { id: number; name: string }; size?: number }) {
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size * 1.18 }} aria-hidden>
      <svg viewBox="0 0 100 118" className="absolute inset-0 h-full w-full drop-shadow-[0_2px_6px_rgba(0,0,0,.45)]">
        <path d="M6 6h88v62c0 26-22 40-44 46C28 108 6 94 6 68Z" fill={jewels[game.id % jewels.length]} stroke="var(--gold)" strokeWidth="3" />
        <path d="M14 14h72v52c0 21-18 33-36 38-18-5-36-17-36-38Z" fill="none" stroke="var(--gold)" strokeOpacity=".45" strokeWidth="1.2" />
      </svg>
      <span className="relative font-sc font-bold text-[#f1d68f]" style={{ fontSize: size * 0.46, marginTop: -size * 0.14 }}>
        {[...game.name][0]?.toUpperCase()}
      </span>
    </span>
  );
}
