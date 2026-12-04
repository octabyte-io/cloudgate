/**
 * C: Fleet. A plan view of the machines Cloudgate runs: server units on a
 * 64-unit lattice, wired like a backplane into the column the form stands in.
 * Nodes level with the form run straight across to a bus on their side; nodes
 * above and below it drop straight in. Nothing bends, so no two runs cross.
 * Three runs are live, in the brand colour, with a packet on each. Everything
 * else is `--line-2` and recedes; the centre is kept clear.
 *
 * Drawn on a 1600×1000 stage, `slice`d so it always fills; a phone sees the
 * runs that drop in from above and below. Deterministic, so server and client
 * agree. Prototype values.
 */
const W = 1600;
const H = 1000;
const CX = W / 2;
const CY = H / 2;
const STEP = 64;
/** The clear core around the column, and the buses either side of it. */
const CORE = { x0: CX - 250, x1: CX + 250, y0: CY - 330, y1: CY + 330 };
const BUS = 46;
/** How far along a bus a run may land. */
const SPAN = { y0: CY - 210, y1: CY + 210 };

function rand(i: number, salt: number) {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

type Node = { x: number; y: number; i: number; label?: string };

const LABELS = ["fra-1", "ams-2", "nyc-1", "sgp-1", "lon-1", "db-primary", "worker-3", "api"];

const between = (x: number) => x > CORE.x0 - BUS - 30 && x < CORE.x1 + BUS + 30;

const NODES: Node[] = (() => {
  const out: Node[] = [];
  let i = 0;
  for (let gx = 0; gx <= W / STEP; gx++) {
    for (let gy = 0; gy <= H / STEP; gy++) {
      const x = gx * STEP;
      const y = gy * STEP;
      const inCore = between(x) && y > CORE.y0 - 60 && y < CORE.y1 + 60;
      // Denser near the column, so a phone's narrow slice still has a fleet.
      const p = between(x) ? 0.2 : 0.13;
      if (inCore || rand(gx * 31 + gy, 3) > p) continue;
      out.push({ x, y, i });
      i++;
    }
  }
  return out.map((n) => ({
    ...n,
    label: n.i % 5 === 2 ? LABELS[((n.i / 5) | 0) % LABELS.length] : undefined,
  }));
})();

function run(n: Node) {
  if (between(n.x)) {
    const above = n.y < CY;
    return `M ${n.x} ${n.y + (above ? 5 : -5)} V ${above ? CORE.y0 + 40 : CORE.y1 - 40}`;
  }
  const left = n.x < CX;
  return `M ${n.x + (left ? 14 : -14)} ${n.y} H ${left ? CORE.x0 - BUS : CORE.x1 + BUS}`;
}

const wireable = (n: Node) => between(n.x) || (n.y >= SPAN.y0 && n.y <= SPAN.y1);

/** Most nodes that can be wired are; the rest just stand there. */
const WIRED = NODES.filter((n) => wireable(n) && rand(n.i, 5) < 0.65);
const LIVE = new Set(
  [WIRED.find((n) => n.x < CX - 300), WIRED.find((n) => n.x > CX + 300), WIRED.find((n) => between(n.x) && n.y > CY)]
    .filter(Boolean)
    .map((n) => n!.i),
);
const isLive = (n: Node) => LIVE.has(n.i);

function Unit({ n, live }: { n: Node; live: boolean }) {
  return (
    <g stroke={live ? "var(--brand)" : undefined}>
      <rect x={n.x - 14} y={n.y - 5} width={28} height={10} rx={2} fill="var(--ground)" />
      <line x1={n.x - 9} y1={n.y} x2={n.x + 2} y2={n.y} />
      <circle cx={n.x + 8} cy={n.y} r={1.6} fill={live ? "var(--brand)" : "currentColor"} stroke="none" />
    </g>
  );
}

export function FleetBackdrop() {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none fixed inset-0 -z-10 size-full text-line-2"
    >
      <defs>
        <radialGradient id="fleet-fade" cx={CX} cy={CY} r={820} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="white" stopOpacity={0.2} />
          <stop offset="30%" stopColor="white" stopOpacity={0.75} />
          <stop offset="75%" stopColor="white" stopOpacity={1} />
          <stop offset="100%" stopColor="white" stopOpacity={0.4} />
        </radialGradient>
        <mask id="fleet-mask">
          <rect width={W} height={H} fill="url(#fleet-fade)" />
        </mask>
      </defs>

      <g mask="url(#fleet-mask)" fill="none" stroke="currentColor" strokeWidth={1}>
        {/* The two buses, and their taps into the column. */}
        {[CORE.x0 - BUS, CORE.x1 + BUS].map((x) => (
          <g key={x}>
            <line x1={x} y1={SPAN.y0 - 24} x2={x} y2={SPAN.y1 + 24} />
            {[CY - 120, CY, CY + 120].map((y) => (
              <g key={y}>
                <line x1={x} y1={y} x2={x < CX ? CORE.x0 : CORE.x1} y2={y} strokeDasharray="2 4" />
                <circle cx={x} cy={y} r={2.5} fill="var(--ground)" />
              </g>
            ))}
          </g>
        ))}

        {WIRED.filter((n) => !isLive(n)).map((n) => (
          <path key={`r${n.i}`} d={run(n)} />
        ))}

        {NODES.map((n) => (
          <g key={n.i}>
            <Unit n={n} live={isLive(n)} />
            {n.label ? (
              <text x={n.x - 14} y={n.y + 20} fill="var(--tx-4)" stroke="none" className="font-mono text-tick">
                {n.label}
              </text>
            ) : null}
          </g>
        ))}

        {/* The live runs, over everything else, each with a packet on it. */}
        {WIRED.filter(isLive).map((n) => (
          <g key={`l${n.i}`} stroke="var(--brand)">
            <path d={run(n)} strokeOpacity={0.7} />
            <path
              d={run(n)}
              pathLength={100}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray="0.01 200"
              strokeDashoffset={-60}
            />
            <Unit n={n} live />
          </g>
        ))}
      </g>
    </svg>
  );
}
