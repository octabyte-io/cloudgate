/**
 * The pieces `AuthBackdrop` draws with. Each one is line art in the stroke it
 * inherits (`--line-2`), and anything that should hide what is behind it is
 * filled with `--ground`, so one drawing serves both themes.
 *
 * Every coordinate that comes out of trigonometry is rounded to two places:
 * the server and the browser can disagree in the last digit of a float, and
 * React reports that as a hydration mismatch on the attribute.
 */

export const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A cloud as one outline: a run of arcs over the points of its top edge, then
 * a flat base. Each arc bulges outward, which is what makes it a cloud and not
 * a mountain range. `flip` hangs the puffs below the base instead, for the
 * cloud an island floats on.
 */
export function cloud(x: number, y: number, scale: number, flip = false) {
  const top: [number, number][] = [
    [0, 0],
    [12, -26],
    [46, -50],
    [92, -42],
    [126, -64],
    [170, -40],
    [196, -14],
    [200, 0],
  ];
  const k = flip ? -1 : 1;
  const pts = top.map(([px, py]) => [
    round(x + px * scale),
    round(y + k * py * scale),
  ]);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const r = round(Math.hypot(bx - ax, by - ay) * 0.56);
    d += ` A ${r} ${r} 0 0 ${flip ? 0 : 1} ${bx} ${by}`;
  }
  return `${d} Z`;
}

type RackProps = {
  x: number;
  base: number;
  w: number;
  h: number;
  lit?: number;
};

/** A rack in elevation, standing on `base`. Slot `lit` has its light on. */
function Rack({ x, base, w, h, lit }: RackProps) {
  const y = base - h;
  const slots = Math.max(1, Math.floor((h - 24) / 22));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={4} fill="var(--ground)" />
      <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={2} />
      {Array.from({ length: slots }, (_, i) => {
        const sy = y + 12 + i * 22;
        const on = lit === i;
        return (
          <g key={i}>
            <line x1={x + 8} y1={sy + 22} x2={x + w - 8} y2={sy + 22} />
            <line x1={x + 18} y1={sy + 11} x2={x + w * 0.45} y2={sy + 11} />
            <circle
              cx={x + w - 22}
              cy={sy + 11}
              r={2.5}
              fill={on ? "var(--brand)" : undefined}
              stroke={on ? "var(--brand)" : undefined}
            />
          </g>
        );
      })}
    </g>
  );
}

export type Island = {
  x: number;
  /** The deck the racks stand on. */
  y: number;
  w: number;
  racks: { dx: number; w: number; h: number }[];
};

/** Racks on a flat deck, the deck on a cloud whose puffs hang below it. */
export function IslandDrawing({ x, y, w, racks }: Island) {
  return (
    <g>
      <path d={cloud(x, y + 14, w / 200, true)} fill="var(--ground)" />
      <rect
        x={x - 6}
        y={y}
        width={w + 12}
        height={14}
        rx={7}
        fill="var(--ground)"
      />
      {racks.map((r, i) => (
        <Rack
          key={i}
          x={x + r.dx}
          base={y}
          w={r.w}
          h={r.h}
          lit={i === 0 ? 1 : undefined}
        />
      ))}
    </g>
  );
}

/** A satellite: a body between two solar panels. `brand` is the live one. */
export function Satellite({
  x,
  y,
  brand,
}: {
  x: number;
  y: number;
  brand?: boolean;
}) {
  return (
    <g stroke={brand ? "var(--brand)" : undefined}>
      <rect
        x={x - 38}
        y={y - 7}
        width={22}
        height={14}
        rx={1}
        fill="var(--ground)"
      />
      <rect
        x={x + 16}
        y={y - 7}
        width={22}
        height={14}
        rx={1}
        fill="var(--ground)"
      />
      <line x1={x - 27} y1={y - 7} x2={x - 27} y2={y + 7} />
      <line x1={x + 27} y1={y - 7} x2={x + 27} y2={y + 7} />
      <line x1={x - 16} y1={y} x2={x - 11} y2={y} />
      <line x1={x + 11} y1={y} x2={x + 16} y2={y} />
      <rect
        x={x - 11}
        y={y - 11}
        width={22}
        height={22}
        rx={3}
        fill="var(--ground)"
      />
      <line x1={x - 5} y1={y - 3} x2={x + 5} y2={y - 3} />
      <circle
        cx={x}
        cy={y + 4}
        r={1.6}
        fill={brand ? "var(--brand)" : "currentColor"}
        stroke="none"
      />
    </g>
  );
}

/**
 * A wire globe, seen side on: meridians are ellipses round its axis, and
 * latitudes are thin ellipses seen a little from above. Only the cap shows,
 * so the latitudes are the ones nearest the top.
 */
export function Globe({
  cx,
  cy,
  r,
  id,
}: {
  cx: number;
  cy: number;
  r: number;
  id: string;
}) {
  return (
    <g>
      <clipPath id={id}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <circle cx={cx} cy={cy} r={r} fill="var(--ground)" />
      <g clipPath={`url(#${id})`}>
        {[0.05, 0.14, 0.26, 0.42, 0.62, 1].map((k) => (
          <ellipse key={k} cx={cx} cy={cy} rx={round(r * k)} ry={r} />
        ))}
        {[0.02, 0.05, 0.09].map((f) => {
          const y = round(cy - r + 2 * r * f);
          const half = round(Math.sqrt(r * r - (cy - y) ** 2));
          return (
            <ellipse key={f} cx={cx} cy={y} rx={half} ry={round(half * 0.14)} />
          );
        })}
      </g>
    </g>
  );
}

/** A point on an ellipse turned `rot` degrees about its centre. */
export function onEllipse(
  e: { cx: number; cy: number; rx: number; ry: number; rot: number },
  deg: number,
) {
  const a = (deg * Math.PI) / 180;
  const t = (e.rot * Math.PI) / 180;
  const ex = e.rx * Math.cos(a);
  const ey = e.ry * Math.sin(a);
  return {
    x: round(e.cx + ex * Math.cos(t) - ey * Math.sin(t)),
    y: round(e.cy + ex * Math.sin(t) + ey * Math.cos(t)),
  };
}
