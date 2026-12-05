import {
  CX, Floor, H, HORIZON, Rack, Scene, STARS, Stars, VIEW, W, cloud, jitter,
} from "./scene";

/* ------------------------------------------------------------------ */
/* E. Aisle: down a row of racks to the far end, where the form is.   */
/* ------------------------------------------------------------------ */

const V = { x: CX, y: 420 };
const AISLE = 1000; // half-width of the aisle at depth f = 1
const TOP = -320; // rack tops at f = 1
const BOT = 1120; // rack feet at f = 1
const rd = (n: number) => Math.round(n * 100) / 100;
const at = (f: number) => ({
  x: rd(AISLE * f),
  top: rd(V.y + (TOP - V.y) * f),
  bot: rd(V.y + (BOT - V.y) * f),
});
const DEPTHS = Array.from({ length: 12 }, (_, k) => rd(0.78 ** (k - 4))).filter((f) => f >= 0.24);
const FAR = DEPTHS[DEPTHS.length - 1];

export function AisleScene() {
  const segs = DEPTHS.slice(0, -1).map((f, k) => [f, DEPTHS[k + 1]] as const);
  return (
    <Scene id="aisle" glowY={V.y}>
      {/* Floor: tiles converging on the far end. */}
      {[-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((u) => (
        <line
          key={u}
          x1={CX + u * at(FAR).x}
          y1={at(FAR).bot}
          x2={CX + u * at(3).x}
          y2={at(3).bot}
        />
      ))}
      {DEPTHS.map((f) => (
        <line key={f} x1={CX - at(f).x} y1={at(f).bot} x2={CX + at(f).x} y2={at(f).bot} />
      ))}
      {/* The cable tray along the ceiling. */}
      {[-70, 70].map((o) => (
        <line key={o} x1={CX + o * FAR} y1={at(FAR).top - 30 * FAR} x2={CX + o * 3} y2={at(3).top - 30 * 3} />
      ))}
      {DEPTHS.map((f) => (
        <line key={`t${f}`} x1={CX - 70 * f} y1={at(f).top - 30 * f} x2={CX + 70 * f} y2={at(f).top - 30 * f} />
      ))}
      {/* Rack faces down both walls, slotted, a few lit. */}
      {[-1, 1].map((side) =>
        segs.map(([f0, f1], k) => {
          const a = at(f0);
          const b = at(f1);
          const xa = CX + side * a.x;
          const xb = CX + side * b.x;
          const slots = 12;
          return (
            <g key={`${side}-${k}`}>
              <path d={`M ${xa} ${a.top} L ${xb} ${b.top} L ${xb} ${b.bot} L ${xa} ${a.bot} Z`} fill="var(--ground)" />
              {Array.from({ length: slots }, (_, j) => {
                const t = (j + 1) / (slots + 1);
                const ya = rd(a.top + (a.bot - a.top) * t);
                const yb = rd(b.top + (b.bot - b.top) * t);
                const lit = (k * 7 + j * 3 + (side > 0 ? 5 : 0)) % 23 === 0;
                const lx = rd(xa + (xb - xa) * 0.2);
                const ly = rd(ya + (yb - ya) * 0.2 - (a.bot - a.top) / (slots + 1) / 2);
                return (
                  <g key={j}>
                    <line x1={xa} y1={ya} x2={xb} y2={yb} />
                    <circle
                      cx={lx}
                      cy={ly}
                      r={Math.max(1.2, 3 * f0)}
                      fill={lit ? "var(--brand)" : undefined}
                      stroke={lit ? "var(--brand)" : undefined}
                    />
                  </g>
                );
              })}
            </g>
          );
        }),
      )}
      {/* The far end: a doorway onto sky. */}
      <rect
        x={CX - at(FAR).x}
        y={at(FAR).top - 30 * FAR}
        width={2 * at(FAR).x}
        height={at(FAR).bot - at(FAR).top + 30 * FAR}
      />
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* F. Islands: racks on clouds, floating, cabled together.            */
/* ------------------------------------------------------------------ */

export type Island = { x: number; y: number; w: number; racks: { dx: number; w: number; h: number }[] };

export const ISLANDS: Island[] = [
  { x: 40, y: 430, w: 300, racks: [{ dx: 50, w: 96, h: 170 }, { dx: 160, w: 76, h: 120 }] },
  { x: 250, y: 200, w: 170, racks: [{ dx: 46, w: 70, h: 96 }] },
  { x: 1090, y: 470, w: 320, racks: [{ dx: 60, w: 104, h: 190 }, { dx: 180, w: 84, h: 136 }] },
  { x: 1050, y: 190, w: 180, racks: [{ dx: 56, w: 70, h: 100 }] },
  { x: -640, y: 330, w: 260, racks: [{ dx: 60, w: 90, h: 150 }] },
  { x: -900, y: 150, w: 160, racks: [{ dx: 40, w: 66, h: 90 }] },
  { x: 1780, y: 360, w: 280, racks: [{ dx: 50, w: 90, h: 140 }, { dx: 160, w: 70, h: 100 }] },
  { x: 2100, y: 170, w: 150, racks: [{ dx: 40, w: 64, h: 86 }] },
];

export function IslandDrawing({ x, y, w, racks }: Island) {
  return (
    <g>
      {/* The cloud it floats on, puffs hanging below a flat deck. */}
      <path d={cloud(x, y + 14, w / 200, true)} fill="var(--ground)" />
      <rect x={x - 6} y={y} width={w + 12} height={14} rx={7} fill="var(--ground)" />
      {racks.map((r, i) => (
        <Rack key={i} x={x + r.dx} base={y} w={r.w} h={r.h} lit={i === 0 ? 1 : undefined} />
      ))}
    </g>
  );
}

export const SEA_ROWS = [
  { y: 760, s: 1.1, step: 230, off: 0 },
  { y: 830, s: 1.35, step: 280, off: 120 },
  { y: 910, s: 1.6, step: 330, off: 40 },
];

export function IslandsScene() {
  // Cables: each island to the next one in toward the middle.
  const cables = [
    [ISLANDS[1], ISLANDS[0].x + ISLANDS[0].w - 40, ISLANDS[0].y - 120],
    [ISLANDS[3], ISLANDS[2].x + 40, ISLANDS[2].y - 140],
    [ISLANDS[4], ISLANDS[0].x, ISLANDS[0].y - 80],
    [ISLANDS[6], ISLANDS[2].x + ISLANDS[2].w, ISLANDS[2].y - 90],
  ] as const;
  return (
    <Scene id="islands">
      <Stars pts={STARS} />
      {[{ x: 520, y: 90, s: 0.5 }, { x: 860, y: 120, s: 0.45 }, { x: -300, y: 520, s: 0.6 }, { x: 1600, y: 560, s: 0.55 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} />
      ))}
      <g strokeDasharray="4 6">
        {cables.map(([isl, tx, ty], i) => {
          const sx = isl.x + (tx > isl.x ? isl.w : 0);
          const sy = isl.y - 30;
          const sag = Math.max(sy, ty) + 40;
          return <path key={i} d={`M ${sx} ${sy} Q ${(sx + tx) / 2} ${sag}, ${tx} ${ty}`} />;
        })}
      </g>
      {ISLANDS.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      {/* A sea of cloud below, in rows that grow toward you. */}
      {SEA_ROWS.map((row) =>
        Array.from({ length: Math.ceil(VIEW.w / row.step) + 2 }, (_, i) => {
          const x = VIEW.x + row.off + i * row.step - 100;
          return <path key={`${row.y}-${i}`} d={cloud(x, row.y + 18 * jitter(i, row.y), row.s)} fill="var(--ground)" />;
        }),
      )}
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* G. Port: container stacks and a crane lowering one into place.     */
/* ------------------------------------------------------------------ */

function Container({ x, y, w = 120, h = 46, brand }: { x: number; y: number; w?: number; h?: number; brand?: boolean }) {
  const ribs = Math.floor((w - 16) / 10);
  return (
    <g stroke={brand ? "var(--brand)" : undefined}>
      <rect x={x} y={y} width={w} height={h} rx={2} fill="var(--ground)" />
      {Array.from({ length: ribs }, (_, i) => (
        <line key={i} x1={x + 10 + i * 10} y1={y + 6} x2={x + 10 + i * 10} y2={y + h - 6} />
      ))}
    </g>
  );
}

/** Stacks as [x, height in containers], standing on the horizon. */
const STACKS: [number, number, number][] = [
  [-900, 3, 120], [-760, 5, 120], [-620, 2, 120], [-440, 4, 120], [-300, 6, 120],
  [-60, 3, 120], [70, 5, 120], [200, 2, 120],
  [1130, 4, 120], [1260, 6, 120], [1390, 3, 120],
  [1640, 5, 120], [1770, 2, 120], [1900, 4, 120], [2100, 3, 120], [2230, 5, 120],
];

export function PortScene() {
  const C = 46;
  const legL = 1080;
  const legR = 1290;
  const beamY = 110;
  const boomEnd = CX - 470;
  const trolleyX = CX - 330;
  const hang = 330;
  return (
    <Scene id="port">
      <Stars pts={STARS} />
      {[{ x: 120, y: 190, s: 0.9 }, { x: 300, y: 70, s: 0.55 }, { x: -560, y: 120, s: 0.8 }, { x: 1700, y: 140, s: 0.85 }, { x: -880, y: 300, s: 0.6 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} />
      ))}
      <Floor />
      {STACKS.map(([x, n, w]) =>
        Array.from({ length: n }, (_, j) => (
          <Container key={`${x}-${j}`} x={x} y={HORIZON - C * (j + 1)} w={w} h={C} />
        )),
      )}
      {/* The crane: two braced legs on the right, a boom out over the middle. */}
      {[legL, legR].map((x) => (
        <g key={x}>
          <rect x={x} y={beamY} width={22} height={HORIZON - beamY} rx={2} fill="var(--ground)" />
          {Array.from({ length: 9 }, (_, i) => {
            const y0 = beamY + 20 + i * 56;
            return <path key={i} d={`M ${x} ${y0} L ${x + 22} ${y0 + 28} L ${x} ${y0 + 56}`} />;
          })}
        </g>
      ))}
      <path d={`M ${legL - 10} ${HORIZON - 260} H ${legR + 32}`} />
      <rect x={boomEnd} y={beamY - 20} width={legR + 120 - boomEnd} height={24} rx={2} fill="var(--ground)" />
      {Array.from({ length: Math.floor((legR + 120 - boomEnd) / 40) }, (_, i) => (
        <line key={i} x1={boomEnd + 20 + i * 40} y1={beamY - 20} x2={boomEnd + 40 + i * 40} y2={beamY + 4} />
      ))}
      <path d={`M ${legL + 11} ${beamY - 20} L ${legL + 120} ${beamY - 110} L ${legR + 120} ${beamY - 20}`} />
      <path d={`M ${legL + 120} ${beamY - 110} L ${boomEnd + 10} ${beamY - 20}`} />
      {/* The trolley, its ropes, and the container on its way down. */}
      <rect x={trolleyX - 26} y={beamY + 4} width={52} height={16} rx={2} fill="var(--ground)" />
      <line x1={trolleyX - 14} y1={beamY + 20} x2={trolleyX - 50} y2={hang} />
      <line x1={trolleyX + 14} y1={beamY + 20} x2={trolleyX + 50} y2={hang} />
      <Container x={trolleyX - 80} y={hang} w={160} h={C} brand />
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* H. Orbit: a planet's rim, with servers on the rings around it.     */
/* ------------------------------------------------------------------ */

export const PLANET = { cx: CX, cy: HORIZON + 1400, r: 1440 };
const rn = (n: number) => Math.round(n * 100) / 100;

export function Satellite({ x, y, brand }: { x: number; y: number; brand?: boolean }) {
  return (
    <g stroke={brand ? "var(--brand)" : undefined}>
      <rect x={x - 38} y={y - 7} width={22} height={14} rx={1} fill="var(--ground)" />
      <rect x={x + 16} y={y - 7} width={22} height={14} rx={1} fill="var(--ground)" />
      <line x1={x - 27} y1={y - 7} x2={x - 27} y2={y + 7} />
      <line x1={x + 27} y1={y - 7} x2={x + 27} y2={y + 7} />
      <line x1={x - 16} y1={y} x2={x - 11} y2={y} />
      <line x1={x + 11} y1={y} x2={x + 16} y2={y} />
      <rect x={x - 11} y={y - 11} width={22} height={22} rx={3} fill="var(--ground)" />
      <line x1={x - 5} y1={y - 3} x2={x + 5} y2={y - 3} />
      <circle cx={x} cy={y + 4} r={1.6} fill={brand ? "var(--brand)" : "currentColor"} stroke="none" />
    </g>
  );
}

/** Two rings, wide and shallow, so they pass behind the form low and high. */
const RINGS = [
  { rx: 860, ry: 150, rot: -5, cy: 470, sats: [40, 140, 222, 318] },
  { rx: 1500, ry: 260, rot: 4, cy: 520, sats: [66, 114, 196, 250, 292, 344] },
];

function ringPoint(g: (typeof RINGS)[number], deg: number) {
  const a = (deg * Math.PI) / 180;
  const rot = (g.rot * Math.PI) / 180;
  const ex = g.rx * Math.cos(a);
  const ey = g.ry * Math.sin(a);
  return { x: rn(CX + ex * Math.cos(rot) - ey * Math.sin(rot)), y: rn(g.cy + ex * Math.sin(rot) + ey * Math.cos(rot)) };
}

export function OrbitScene() {
  const { cx, cy, r } = PLANET;
  const top = cy - r;
  return (
    <Scene id="orbit">
      <Stars pts={[...STARS, [180, 120], [1240, 220], [-500, 90], [1700, 260], [-860, 40], [2200, 120], [40, 520], [1420, 500], [-260, 430], [1900, 480]]} />
      {RINGS.map((g, i) => (
        <ellipse key={i} cx={CX} cy={g.cy} rx={g.rx} ry={g.ry} transform={`rotate(${g.rot} ${CX} ${g.cy})`} strokeDasharray={i === 1 ? "3 8" : undefined} />
      ))}
      <clipPath id="orbit-planet">
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <circle cx={cx} cy={cy} r={r} fill="var(--ground)" />
      <g clipPath="url(#orbit-planet)">
        {/* Meridians: ellipses round the planet's axis, seen side on. */}
        {[0.06, 0.16, 0.3, 0.48, 0.7, 1].map((k) => (
          <ellipse key={k} cx={cx} cy={cy} rx={rn(r * k)} ry={r} />
        ))}
        {/* Latitudes, seen a little from above. */}
        {[40, 110, 210].map((d) => {
          const y = top + d;
          const half = rn(Math.sqrt(r * r - (cy - y) ** 2));
          return <ellipse key={d} cx={cx} cy={y} rx={half} ry={rn(d * 0.22)} />;
        })}
      </g>
      {[{ x: 60, y: HORIZON + 40, s: 0.9 }, { x: -420, y: HORIZON + 90, s: 0.8 }, { x: 1080, y: HORIZON + 50, s: 1 }, { x: 1640, y: HORIZON + 100, s: 0.75 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} fill="var(--ground)" />
      ))}
      {/* The near half of each ring, over the planet, so they wrap round it. */}
      {RINGS.map((g, i) => (
        <path
          key={`n${i}`}
          d={`M ${CX - g.rx} ${g.cy} A ${g.rx} ${g.ry} 0 0 0 ${CX + g.rx} ${g.cy}`}
          transform={`rotate(${g.rot} ${CX} ${g.cy})`}
          strokeDasharray={i === 1 ? "3 8" : undefined}
        />
      ))}
      {RINGS.flatMap((g, i) =>
        g.sats.map((deg, j) => {
          const p = ringPoint(g, deg);
          return <Satellite key={`${i}-${j}`} x={p.x} y={p.y} brand={i === 0 && j === 1} />;
        }),
      )}
    </Scene>
  );
}
