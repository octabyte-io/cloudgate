/**
 * The frame every scene shares, lifted from today's `AuthBackdrop` so the new
 * drawings keep its feel: line art in `--line-2`, solid shapes filled with
 * `--ground`, one `--brand` glow behind the form, a mask that thins the
 * drawing behind the column, and a 1440×900 stage with sky above and wings
 * either side, as tall as the viewport and cropped only at its sides.
 */
export const W = 1440;
export const H = 900;
export const CX = W / 2;
export const HORIZON = 650;
const HEADROOM = 70;
const WINGS = 1080;
export const VIEW = { x: -WINGS, y: -HEADROOM, w: W + 2 * WINGS, h: H + HEADROOM };

export function jitter(i: number, salt: number) {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v) - 0.5;
}

/** Today's cloud: arcs over the points of its top edge, then a flat base. */
export function cloud(x: number, y: number, scale: number, flip = false) {
  const top: [number, number][] = [
    [0, 0], [12, -26], [46, -50], [92, -42], [126, -64], [170, -40], [196, -14], [200, 0],
  ];
  const k = flip ? -1 : 1;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const pts = top.map(([px, py]) => [r2(x + px * scale), r2(y + k * py * scale)]);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const r = r2(Math.hypot(bx - ax, by - ay) * 0.56);
    d += ` A ${r} ${r} 0 0 ${flip ? 0 : 1} ${bx} ${by}`;
  }
  return `${d} Z`;
}

/** A rack in elevation, standing on `base`. */
export function Rack({ x, base, w, h, lit }: { x: number; base: number; w: number; h: number; lit?: number }) {
  const y = base - h;
  const slots = Math.max(1, Math.floor((h - 24) / 22));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={4} fill="var(--ground)" />
      <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={2} />
      {Array.from({ length: slots }, (_, i) => {
        const sy = y + 12 + i * 22;
        return (
          <g key={i}>
            <line x1={x + 8} y1={sy + 22} x2={x + w - 8} y2={sy + 22} />
            <line x1={x + 18} y1={sy + 11} x2={x + w * 0.45} y2={sy + 11} />
            <circle
              cx={x + w - 22}
              cy={sy + 11}
              r={2.5}
              fill={lit === i ? "var(--brand)" : undefined}
              stroke={lit === i ? "var(--brand)" : undefined}
            />
          </g>
        );
      })}
    </g>
  );
}

export function Stars({ pts }: { pts: [number, number][] }) {
  return (
    <>
      {pts.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} />
      ))}
    </>
  );
}

export const STARS: [number, number][] = [
  [260, 60], [520, 150], [610, 70], [870, 56], [930, 170], [1300, 90], [70, 300], [1380, 360],
  [-300, 40], [-700, 230], [1620, 40], [1960, 210], [-120, 160], [1800, 330], [400, 20], [1100, 30],
];

/** Rays to a point above the horizon, and rows that widen toward you. */
export function Floor({ vanishY = 520 }: { vanishY?: number }) {
  const t = (HORIZON - vanishY) / (H - vanishY);
  return (
    <>
      <line x1={VIEW.x} y1={HORIZON} x2={VIEW.x + VIEW.w} y2={HORIZON} />
      {Array.from({ length: 72 }, (_, i) => {
        const xb = -5000 + i * 160;
        return <line key={xb} x1={CX + (xb - CX) * t} y1={HORIZON} x2={xb} y2={H} />;
      })}
      {Array.from({ length: 7 }, (_, i) => HORIZON + (H - HORIZON) * ((i + 1) / 7) ** 2).map((y) => (
        <line key={y} x1={VIEW.x} y1={y} x2={VIEW.x + VIEW.w} y2={y} />
      ))}
    </>
  );
}

export function Scene({
  id,
  glowY = 430,
  children,
}: {
  id: string;
  glowY?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}
      className="pointer-events-none fixed inset-y-0 left-1/2 -z-10 h-full w-auto max-w-none -translate-x-1/2 text-line-2 max-hd:opacity-50"
    >
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.16} />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-fade`} cx={CX} cy={380} r={760} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.4} />
          <stop offset="28%" stopColor="#fff" stopOpacity={0.5} />
          <stop offset="60%" stopColor="#fff" stopOpacity={1} />
        </radialGradient>
        <mask id={`${id}-mask`}>
          <rect x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <ellipse cx={CX} cy={glowY} rx={360} ry={300} fill={`url(#${id}-glow)`} />
      <g
        mask={`url(#${id}-mask)`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </g>
    </svg>
  );
}
