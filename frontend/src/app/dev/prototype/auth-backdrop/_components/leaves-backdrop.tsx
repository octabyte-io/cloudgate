/**
 * A: Leaves. The glyph's own cut, at the size of the page: three slanted
 * leaves of a gate, stepping down in strength left to right as the glyph's do,
 * with the form standing in the middle one. The cuts between them are bare
 * `--ground`. Brand-tinted, so an operator's colour reaches it.
 *
 * Prototype values: the mixes below would become tokens if this is chosen.
 */
const GAP = "min(268px, 46vw)";
const CUT = "14px";
const SLANT = "skewX(-8deg)";

function mix(pct: number) {
  return `color-mix(in oklch, var(--brand) ${pct}%, transparent)`;
}

export function LeavesBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        maskImage:
          "linear-gradient(to bottom, black 0%, black 55%, transparent 100%)",
      }}
    >
      {/* Left leaf: the strongest, as the glyph's is. */}
      <div
        className="absolute"
        style={{
          top: "-10%",
          bottom: "-10%",
          right: `calc(50% + ${GAP} + ${CUT})`,
          width: "120vw",
          transform: SLANT,
          background: `repeating-linear-gradient(90deg, ${mix(9)} 0 1px, transparent 1px 22px), linear-gradient(to left, ${mix(16)}, ${mix(3)} 60%)`,
          borderRight: "1px solid var(--brand-line)",
        }}
      />
      {/* Middle leaf: where the form stands. */}
      <div
        className="absolute"
        style={{
          top: "-10%",
          bottom: "-10%",
          left: `calc(50% - ${GAP})`,
          right: `calc(50% - ${GAP})`,
          transform: SLANT,
          background: `linear-gradient(to bottom, ${mix(9)}, ${mix(4)})`,
        }}
      />
      {/* Right leaf: the faintest. */}
      <div
        className="absolute"
        style={{
          top: "-10%",
          bottom: "-10%",
          left: `calc(50% + ${GAP} + ${CUT})`,
          width: "120vw",
          transform: SLANT,
          background: `repeating-linear-gradient(90deg, ${mix(6)} 0 1px, transparent 1px 22px), linear-gradient(to right, ${mix(9)}, ${mix(1)} 60%)`,
          borderLeft: "1px solid var(--brand-line)",
        }}
      />
    </div>
  );
}
