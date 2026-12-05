import { CX, HORIZON, Rack, Scene, STARS, Stars, VIEW, cloud, jitter } from "./scene";
import { ISLANDS, type Island, IslandDrawing, PLANET, Satellite, SEA_ROWS } from "./scenes";

const rn = (n: number) => Math.round(n * 100) / 100;

function CloudSea({ rows = SEA_ROWS }: { rows?: typeof SEA_ROWS }) {
  return (
    <>
      {rows.map((row) =>
        Array.from({ length: Math.ceil(VIEW.w / row.step) + 2 }, (_, i) => {
          const x = VIEW.x + row.off + i * row.step - 100;
          return <path key={`${row.y}-${i}`} d={cloud(x, rn(row.y + 18 * jitter(i, row.y)), row.s)} fill="var(--ground)" />;
        }),
      )}
    </>
  );
}

/* ================================================================== */
/* Islands                                                             */
/* ================================================================== */

/**
 * F2. Archipelago: many smaller islands at different depths, the far ones
 * higher and smaller, so the sky has distance. One thin row of cloud sea.
 */
const ARCHIPELAGO: Island[] = (() => {
  const out: Island[] = [];
  for (let i = 0; i < 46; i++) {
    const x = VIEW.x + 60 + ((i * 397) % (VIEW.w - 260));
    const y = 120 + (((i * 173) % 560) | 0);
    // Keep the column clear.
    if (x > CX - 420 && x < CX + 280 && y < 720) continue;
    const s = 0.45 + (y / 700) * 0.6;
    const w = rn(190 * s);
    const two = jitter(i, 4) > 0;
    out.push({
      x,
      y,
      w,
      racks: two
        ? [{ dx: rn(w * 0.18), w: rn(56 * s), h: rn(120 * s) }, { dx: rn(w * 0.55), w: rn(44 * s), h: rn(82 * s) }]
        : [{ dx: rn(w * 0.32), w: rn(60 * s), h: rn(110 * s) }],
    });
  }
  return out.sort((a, b) => a.y - b.y);
})();

export function ArchipelagoScene() {
  return (
    <Scene id="arch">
      <Stars pts={STARS} />
      {ARCHIPELAGO.map((isl) => (
        <IslandDrawing key={`${isl.x}-${isl.y}`} {...isl} />
      ))}
      <CloudSea rows={[{ y: 860, s: 1.3, step: 260, off: 60 }, { y: 940, s: 1.6, step: 320, off: 0 }]} />
    </Scene>
  );
}

/**
 * F3. Landing: the form stands on a broad island of its own, and suspension
 * bridges run out to the islands either side. One bridge carries packets in
 * the brand colour.
 */
export function Bridge({ x1, y1, x2, y2, live }: { x1: number; y1: number; x2: number; y2: number; live?: boolean }) {
  const sag = 34;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sag;
  const n = 9;
  const pt = (t: number) => ({
    x: (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2,
    y: (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2,
  });
  return (
    <g stroke={live ? "var(--brand)" : undefined}>
      <path d={`M ${x1} ${y1} Q ${mx} ${my}, ${x2} ${y2}`} />
      <path d={`M ${x1} ${y1 - 30} Q ${mx} ${my - 70}, ${x2} ${y2 - 30}`} />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 1) / (n + 1);
        const d = pt(t);
        const top = (1 - t) ** 2 * (y1 - 30) + 2 * (1 - t) * t * (my - 70) + t * t * (y2 - 30);
        return <line key={i} x1={rn(d.x)} y1={rn(d.y)} x2={rn(d.x)} y2={rn(top)} />;
      })}
      {live
        ? [0.3, 0.62].map((t) => {
            const d = pt(t);
            return <circle key={t} cx={rn(d.x)} cy={rn(d.y - 6)} r={3.5} fill="var(--brand)" stroke="none" />;
          })
        : null}
    </g>
  );
}

export const LANDING = { x: CX - 330, y: 690, w: 660 };
export const SIDE: Island[] = [
  { x: -40, y: 640, w: 280, racks: [{ dx: 50, w: 96, h: 170 }, { dx: 160, w: 76, h: 120 }] },
  { x: 1210, y: 650, w: 290, racks: [{ dx: 60, w: 104, h: 190 }, { dx: 180, w: 84, h: 136 }] },
  { x: 230, y: 250, w: 170, racks: [{ dx: 46, w: 70, h: 96 }] },
  { x: 1060, y: 230, w: 180, racks: [{ dx: 56, w: 70, h: 100 }] },
  { x: -620, y: 470, w: 260, racks: [{ dx: 60, w: 90, h: 150 }] },
  { x: 1780, y: 480, w: 280, racks: [{ dx: 50, w: 90, h: 140 }] },
  { x: -880, y: 220, w: 160, racks: [{ dx: 40, w: 66, h: 90 }] },
  { x: 2100, y: 230, w: 150, racks: [{ dx: 40, w: 64, h: 86 }] },
];

export function LandingScene() {
  return (
    <Scene id="landing" glowY={470}>
      <Stars pts={STARS} />
      {[{ x: 520, y: 90, s: 0.5 }, { x: 860, y: 120, s: 0.45 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} />
      ))}
      <Bridge x1={SIDE[0].x + SIDE[0].w} y1={SIDE[0].y} x2={LANDING.x + 20} y2={LANDING.y} live />
      <Bridge x1={LANDING.x + LANDING.w - 20} y1={LANDING.y} x2={SIDE[1].x} y2={SIDE[1].y} />
      <Bridge x1={SIDE[4].x + SIDE[4].w} y1={SIDE[4].y} x2={SIDE[0].x} y2={SIDE[0].y} />
      <Bridge x1={SIDE[1].x + SIDE[1].w} y1={SIDE[1].y} x2={SIDE[5].x} y2={SIDE[5].y} />
      {SIDE.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      {/* The island the form stands on: racks only at its ends. */}
      <IslandDrawing
        x={LANDING.x}
        y={LANDING.y}
        w={LANDING.w}
        racks={[]}
      />
      <CloudSea rows={[{ y: 880, s: 1.35, step: 280, off: 120 }, { y: 960, s: 1.6, step: 330, off: 40 }]} />
    </Scene>
  );
}

/**
 * F4. Falls: today's islands, with data pouring off their edges into the
 * cloud sea as dashed streams. One stream in the brand colour.
 */
export function FallsScene() {
  return (
    <Scene id="falls">
      <Stars pts={STARS} />
      {[{ x: 520, y: 90, s: 0.5 }, { x: 860, y: 120, s: 0.45 }, { x: -300, y: 560, s: 0.6 }, { x: 1600, y: 600, s: 0.55 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} />
      ))}
      {ISLANDS.map((isl, i) =>
        [0.12, 0.2, 0.86].map((f, j) => {
          const x = rn(isl.x + isl.w * f);
          const live = i === 0 && j === 2;
          return (
            <line
              key={`${i}-${j}`}
              x1={x}
              y1={isl.y + 50}
              x2={x}
              y2={820}
              strokeDasharray={j === 1 ? "2 10" : "8 8"}
              stroke={live ? "var(--brand)" : undefined}
              strokeOpacity={live ? 0.8 : undefined}
            />
          );
        }),
      )}
      {ISLANDS.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      <CloudSea />
    </Scene>
  );
}

/* ================================================================== */
/* Orbit                                                               */
/* ================================================================== */

export function Globe({ cx, cy, r, id, lats = [0.12, 0.3, 0.52], meridians = [0.15, 0.38, 0.62, 0.85, 1] }: {
  cx: number; cy: number; r: number; id: string; lats?: number[]; meridians?: number[];
}) {
  return (
    <g>
      <clipPath id={id}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <circle cx={cx} cy={cy} r={r} fill="var(--ground)" />
      <g clipPath={`url(#${id})`}>
        {meridians.map((k) => (
          <ellipse key={k} cx={cx} cy={cy} rx={rn(r * k)} ry={r} />
        ))}
        {lats.map((f) => {
          const y = rn(cy - r + 2 * r * f);
          const half = rn(Math.sqrt(Math.max(0, r * r - (cy - y) ** 2)));
          return <ellipse key={f} cx={cx} cy={y} rx={half} ry={rn(half * 0.14)} />;
        })}
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} />
      </g>
    </g>
  );
}

/**
 * H2. Ringed planet: a whole planet low on the right with a tilted ring
 * round it, satellites riding the ring, and a small moon top left.
 */
export function RingedScene() {
  const P = { cx: CX + 470, cy: 700, r: 270 };
  const ring = { rx: 560, ry: 92, rot: -14 };
  const sat = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    const t = (ring.rot * Math.PI) / 180;
    const ex = ring.rx * Math.cos(a);
    const ey = ring.ry * Math.sin(a);
    return { x: rn(P.cx + ex * Math.cos(t) - ey * Math.sin(t)), y: rn(P.cy + ex * Math.sin(t) + ey * Math.cos(t)) };
  };
  const tf = `rotate(${ring.rot} ${P.cx} ${P.cy})`;
  return (
    <Scene id="ringed" glowY={430}>
      <Stars pts={[...STARS, [180, 120], [1240, 220], [-500, 90], [1700, 260], [40, 520], [-260, 430], [1900, 480], [300, 700], [-700, 640]]} />
      {/* The far half of the ring, behind the planet. */}
      <path d={`M ${P.cx - ring.rx} ${P.cy} A ${ring.rx} ${ring.ry} 0 0 1 ${P.cx + ring.rx} ${P.cy}`} transform={tf} />
      <path d={`M ${P.cx - ring.rx + 40} ${P.cy} A ${ring.rx - 40} ${ring.ry - 8} 0 0 1 ${P.cx + ring.rx - 40} ${P.cy}`} transform={tf} strokeDasharray="2 7" />
      <Globe cx={P.cx} cy={P.cy} r={P.r} id="ringed-globe" />
      {/* The near half, over it. */}
      <path d={`M ${P.cx - ring.rx} ${P.cy} A ${ring.rx} ${ring.ry} 0 0 0 ${P.cx + ring.rx} ${P.cy}`} transform={tf} />
      <path d={`M ${P.cx - ring.rx + 40} ${P.cy} A ${ring.rx - 40} ${ring.ry - 8} 0 0 0 ${P.cx + ring.rx - 40} ${P.cy}`} transform={tf} strokeDasharray="2 7" />
      {[20, 75, 160, 250, 300].map((d, i) => {
        const p = sat(d);
        return <Satellite key={d} x={p.x} y={p.y} brand={i === 2} />;
      })}
      {/* A moon. */}
      <circle cx={CX - 560} cy={190} r={54} fill="var(--ground)" />
      {[[-574, 176, 9], [-540, 206, 6], [-584, 214, 4]].map(([dx, y, r]) => (
        <circle key={dx} cx={CX + dx + 0} cy={y} r={r} />
      ))}
      {[{ x: -820, y: 760, s: 0.8 }, { x: 60, y: 820, s: 0.9 }, { x: 1700, y: 820, s: 0.8 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} fill="var(--ground)" />
      ))}
    </Scene>
  );
}

/**
 * H3. Constellation: a low planet rim and a sky whose stars are joined into
 * small networks, each star a node. One network is drawn in the brand colour.
 */
const NETS: { pts: [number, number][]; links: [number, number][]; live?: boolean }[] = [
  { pts: [[90, 140], [230, 90], [320, 210], [180, 300], [380, 360]], links: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4]] },
  { pts: [[1080, 120], [1210, 70], [1330, 160], [1250, 290], [1120, 250]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3]], live: true },
  { pts: [[-420, 110], [-300, 220], [-500, 320], [-180, 330]], links: [[0, 1], [1, 2], [1, 3]] },
  { pts: [[1700, 120], [1820, 230], [1960, 150], [2080, 280]], links: [[0, 1], [1, 2], [2, 3]] },
  { pts: [[-860, 260], [-760, 140], [-700, 380]], links: [[0, 1], [0, 2]] },
  { pts: [[-60, 470], [70, 540], [-120, 600]], links: [[0, 1], [0, 2]] },
  { pts: [[1440, 470], [1560, 420], [1600, 560]], links: [[0, 1], [1, 2]] },
];

export function ConstellationScene() {
  const { cx, cy, r } = PLANET;
  return (
    <Scene id="constellation">
      <Stars pts={[[520, 150], [610, 70], [870, 56], [930, 170], [1960, 40], [-700, 40], [2200, 100]]} />
      {NETS.map((n, i) => (
        <g key={i} stroke={n.live ? "var(--brand)" : undefined}>
          {n.links.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={n.pts[a][0]} y1={n.pts[a][1]} x2={n.pts[b][0]} y2={n.pts[b][1]} strokeDasharray="3 5" />
          ))}
          {n.pts.map(([x, y], j) => (
            <g key={j}>
              <rect x={x - 7} y={y - 7} width={14} height={14} rx={3} fill="var(--ground)" />
              <circle cx={x} cy={y} r={1.8} fill={n.live ? "var(--brand)" : "currentColor"} stroke="none" />
            </g>
          ))}
        </g>
      ))}
      <Globe cx={cx} cy={cy + 80} r={r} id="constellation-globe" lats={[0.02, 0.05, 0.09]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      {[{ x: 120, y: HORIZON + 70, s: 0.9 }, { x: 1040, y: HORIZON + 80, s: 1 }, { x: -420, y: HORIZON + 120, s: 0.8 }, { x: 1640, y: HORIZON + 130, s: 0.75 }].map((c) => (
        <path key={c.x} d={cloud(c.x, c.y, c.s)} fill="var(--ground)" />
      ))}
    </Scene>
  );
}

/**
 * H4. Ground station: the same planet rim, with dishes and racks standing on
 * its curve, beaming (dashed) up to satellites in the sky.
 */
export function Dish() {
  return (
    <g>
      <line x1={0} y1={0} x2={0} y2={-34} />
      <path d="M -26 -56 A 30 30 0 0 0 22 -28 Z" fill="var(--ground)" transform="rotate(-10 0 -40)" />
      <line x1={-2} y1={-44} x2={12} y2={-66} />
      <circle cx={12} cy={-66} r={2.5} fill="var(--ground)" />
      <path d="M -12 0 L 0 -14 L 12 0 Z" fill="var(--ground)" />
    </g>
  );
}

export function StationScene() {
  const { cx, cy, r } = PLANET;
  const on = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return { x: rn(cx + r * Math.sin(a)), y: rn(cy - r * Math.cos(a)) };
  };
  const SATS = [
    { x: 300, y: 150 }, { x: 1140, y: 130 }, { x: -260, y: 240 }, { x: 1720, y: 210 }, { x: -760, y: 120 }, { x: 2150, y: 110 },
  ];
  const STATIONS: { deg: number; kind: "dish" | "rack"; to?: number }[] = [
    { deg: -15, kind: "dish", to: 0 }, { deg: -19, kind: "rack" }, { deg: -27, kind: "dish", to: 2 },
    { deg: -40, kind: "dish", to: 4 }, { deg: 15, kind: "dish", to: 1 }, { deg: 19, kind: "rack" },
    { deg: 27, kind: "dish", to: 3 }, { deg: 40, kind: "dish", to: 5 }, { deg: -32, kind: "rack" }, { deg: 33, kind: "rack" },
  ];
  return (
    <Scene id="station">
      <Stars pts={[...STARS, [180, 120], [1240, 220], [-500, 90], [1700, 260], [40, 520], [1420, 500]]} />
      <g strokeDasharray="3 7">
        {STATIONS.filter((s) => s.to !== undefined).map((s, i) => {
          const p = on(s.deg);
          const t = SATS[s.to!];
          return (
            <line key={i} x1={rn(p.x + 100 * Math.sin((s.deg * Math.PI) / 180))} y1={rn(p.y - 100 * Math.cos((s.deg * Math.PI) / 180))} x2={t.x} y2={t.y + 12} data-k={s.deg} stroke={s.to === 1 ? "var(--brand)" : undefined} strokeOpacity={s.to === 1 ? 0.7 : undefined} />
          );
        })}
      </g>
      {SATS.map((s, i) => (
        <Satellite key={i} x={s.x} y={s.y} brand={i === 1} />
      ))}
      <Globe cx={cx} cy={cy} r={r} id="station-globe" lats={[0.03, 0.07, 0.12]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      {STATIONS.map((s, i) => {
        const p = on(s.deg);
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${s.deg})`}>
            {s.kind === "dish" ? <g transform="scale(1.7)"><Dish /></g> : <Rack x={-30} base={2} w={60} h={96} />}
          </g>
        );
      })}
    </Scene>
  );
}
