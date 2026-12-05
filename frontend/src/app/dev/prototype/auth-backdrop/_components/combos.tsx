import { CX, HORIZON, Rack, Scene, STARS, Stars, cloud, jitter } from "./scene";
import { ISLANDS, type Island, IslandDrawing, PLANET, Satellite } from "./scenes";
import { Bridge, Dish, Globe, LANDING, SIDE } from "./variations";

/**
 * Islands and Orbit, combined: racks on floating cloud islands, with a planet
 * below them instead of the cloud sea, and satellites in the sky above.
 */
const rn = (n: number) => Math.round(n * 100) / 100;

const SKY: [number, number][] = [
  ...STARS, [180, 120], [1240, 220], [-500, 90], [1700, 260], [-860, 40], [2200, 120], [40, 520], [1420, 500], [-260, 430], [1900, 480],
];

/** Low clouds clinging to the planet's rim, filled so they hide it. */
function RimClouds({ top, list }: { top: number; list: { x: number; dy: number; s: number }[] }) {
  return (
    <>
      {list.map((c) => (
        <path key={c.x} d={cloud(c.x, top + c.dy, c.s)} fill="var(--ground)" />
      ))}
    </>
  );
}

function ellipsePoint(cx: number, cy: number, rx: number, ry: number, rot: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  const t = (rot * Math.PI) / 180;
  const ex = rx * Math.cos(a);
  const ey = ry * Math.sin(a);
  return { x: rn(cx + ex * Math.cos(t) - ey * Math.sin(t)), y: rn(cy + ex * Math.sin(t) + ey * Math.cos(t)) };
}

/* ------------------------------------------------------------------ */
/* K1. Above the planet: today's islands, a planet where the cloud sea */
/* was, and an orbit ring with satellites running behind the islands. */
/* ------------------------------------------------------------------ */

export function AboveScene() {
  const { cx, cy, r } = PLANET;
  const ring = { cx: CX, cy: 360, rx: 1100, ry: 230, rot: -4 };
  const lifted = ISLANDS.map((i) => ({ ...i, y: i.y - 30 }));
  return (
    <Scene id="above">
      <Stars pts={SKY} />
      <ellipse cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} transform={`rotate(${ring.rot} ${ring.cx} ${ring.cy})`} strokeDasharray="3 8" />
      {[200, 238, 302, 340, 20, 160].map((d, i) => {
        const p = ellipsePoint(ring.cx, ring.cy, ring.rx, ring.ry, ring.rot, d);
        return <Satellite key={d} x={p.x} y={p.y} brand={i === 3} />;
      })}
      <g strokeDasharray="4 6">
        <path d={`M ${lifted[1].x + 120} ${lifted[1].y + 40} Q ${lifted[1].x + 60} ${lifted[0].y - 20}, ${lifted[0].x + 200} ${lifted[0].y - 40}`} />
        <path d={`M ${lifted[3].x + 60} ${lifted[3].y + 40} Q ${lifted[3].x + 80} ${lifted[2].y - 30}, ${lifted[2].x + 100} ${lifted[2].y - 50}`} />
      </g>
      {lifted.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      <Globe cx={cx} cy={cy + 40} r={r} id="above-globe" lats={[0.02, 0.05, 0.09]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      <RimClouds top={HORIZON + 40} list={[{ x: 60, dy: 30, s: 0.9 }, { x: -420, dy: 90, s: 0.8 }, { x: 1080, dy: 40, s: 1 }, { x: 1640, dy: 100, s: 0.75 }, { x: 440, dy: 0, s: 0.55 }, { x: 880, dy: 4, s: 0.5 }]} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* K2. Orbiting islands: the islands themselves ride a tilted orbit    */
/* round the form, smaller on the far side, over a planet's rim.       */
/* ------------------------------------------------------------------ */

const ORBIT = { cx: CX, cy: 400, rx: 760, ry: 210, rot: -7 };
const RIDERS = [0, 35, 145, 180, 210, 235, 305, 330].map((deg, i) => {
  const p = ellipsePoint(ORBIT.cx, ORBIT.cy, ORBIT.rx, ORBIT.ry, ORBIT.rot, deg);
  const near = Math.sin((deg * Math.PI) / 180); // 1 = front, -1 = back
  const s = rn(0.62 + 0.3 * (near + 1) / 2);
  const w = rn(200 * s);
  const tall = jitter(i, 8) > 0;
  const isl: Island = {
    x: rn(p.x - w / 2),
    y: p.y,
    w,
    racks: tall
      ? [{ dx: rn(w * 0.2), w: rn(60 * s), h: rn(130 * s) }, { dx: rn(w * 0.56), w: rn(46 * s), h: rn(86 * s) }]
      : [{ dx: rn(w * 0.34), w: rn(62 * s), h: rn(104 * s) }],
  };
  return { isl, near };
});

export function RidingScene() {
  const { cx, cy, r } = PLANET;
  const tf = `rotate(${ORBIT.rot} ${ORBIT.cx} ${ORBIT.cy})`;
  const back = RIDERS.filter((x) => x.near < 0).sort((a, b) => a.isl.y - b.isl.y);
  const front = RIDERS.filter((x) => x.near >= 0).sort((a, b) => a.isl.y - b.isl.y);
  return (
    <Scene id="riding">
      <Stars pts={SKY} />
      <path d={`M ${ORBIT.cx - ORBIT.rx} ${ORBIT.cy} A ${ORBIT.rx} ${ORBIT.ry} 0 0 1 ${ORBIT.cx + ORBIT.rx} ${ORBIT.cy}`} transform={tf} />
      {back.map(({ isl }) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      <Globe cx={cx} cy={cy + 120} r={r} id="riding-globe" lats={[0.02, 0.05, 0.09]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      <path d={`M ${ORBIT.cx - ORBIT.rx} ${ORBIT.cy} A ${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${ORBIT.cx + ORBIT.rx} ${ORBIT.cy}`} transform={tf} />
      {front.map(({ isl }) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      {[{ x: 1500, y: 160 }, { x: -260, y: 170 }, { x: 2000, y: 360 }, { x: -720, y: 330 }].map((p, i) => (
        <Satellite key={p.x} x={p.x} y={p.y} brand={i === 0} />
      ))}
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* K3. Landing in orbit: the form on its own island, bridges out to    */
/* the server islands, and a planet far below instead of a cloud sea.  */
/* ------------------------------------------------------------------ */

export function LandingOrbitScene() {
  const r = 1500;
  const cy = 790 + r;
  return (
    <Scene id="landorbit" glowY={470}>
      <Stars pts={SKY} />
      {[{ x: 330, y: 110 }, { x: 1110, y: 90 }, { x: -300, y: 200 }, { x: 1760, y: 170 }].map((p, i) => (
        <Satellite key={p.x} x={p.x} y={p.y} brand={i === 1} />
      ))}
      <Globe cx={CX} cy={cy} r={r} id="landorbit-globe" lats={[0.02, 0.05, 0.09]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      <RimClouds top={790} list={[{ x: 120, dy: 50, s: 0.8 }, { x: 1150, dy: 60, s: 0.85 }, { x: -500, dy: 110, s: 0.8 }]} />
      <Bridge x1={SIDE[0].x + SIDE[0].w} y1={SIDE[0].y} x2={LANDING.x + 20} y2={LANDING.y} live />
      <Bridge x1={LANDING.x + LANDING.w - 20} y1={LANDING.y} x2={SIDE[1].x} y2={SIDE[1].y} />
      <Bridge x1={SIDE[4].x + SIDE[4].w} y1={SIDE[4].y} x2={SIDE[0].x} y2={SIDE[0].y} />
      <Bridge x1={SIDE[1].x + SIDE[1].w} y1={SIDE[1].y} x2={SIDE[5].x} y2={SIDE[5].y} />
      {SIDE.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      <IslandDrawing x={LANDING.x} y={LANDING.y} w={LANDING.w} racks={[]} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ */
/* K4. Uplink: today's islands carry dishes beside their racks and    */
/* beam up to satellites; the planet's rim is below them.             */
/* ------------------------------------------------------------------ */

const UP_SATS = [
  { x: 470, y: 70 }, { x: 980, y: 60 }, { x: -260, y: 90 }, { x: 1760, y: 90 }, { x: -820, y: 60 }, { x: 2160, y: 70 },
];

export function UplinkScene() {
  const { cx, cy, r } = PLANET;
  // Each island's first rack carries a dish on its roof, beaming to a satellite.
  const links = [
    { i: 0, sat: 0 }, { i: 1, sat: 0 }, { i: 2, sat: 1 }, { i: 3, sat: 1 },
    { i: 4, sat: 2 }, { i: 6, sat: 3 }, { i: 5, sat: 4 }, { i: 7, sat: 5 },
  ].map((l) => {
    const isl = ISLANDS[l.i];
    const rk = isl.racks[0];
    const x = isl.x + rk.dx + rk.w / 2;
    const y = isl.y - rk.h;
    return { ...l, x, y, tipX: rn(x + 12 * 1.2), tipY: rn(y - 66 * 1.2) };
  });
  return (
    <Scene id="uplink">
      <Stars pts={SKY} />
      <g strokeDasharray="3 7">
        {links.map(({ i, sat, tipX, tipY }) => {
          const s = UP_SATS[sat];
          const live = sat === 1 && i === 2;
          return (
            <line key={i} x1={tipX} y1={tipY} x2={s.x} y2={s.y + 12} stroke={live ? "var(--brand)" : undefined} strokeOpacity={live ? 0.7 : undefined} />
          );
        })}
      </g>
      {UP_SATS.map((s, i) => (
        <Satellite key={i} x={s.x} y={s.y} brand={i === 1} />
      ))}
      <Globe cx={cx} cy={cy + 60} r={r} id="uplink-globe" lats={[0.02, 0.05, 0.09]} meridians={[0.05, 0.14, 0.26, 0.42, 0.62, 1]} />
      <RimClouds top={HORIZON + 60} list={[{ x: 60, dy: 30, s: 0.9 }, { x: -420, dy: 90, s: 0.8 }, { x: 1080, dy: 40, s: 1 }, { x: 1640, dy: 100, s: 0.75 }]} />
      {ISLANDS.map((isl) => (
        <IslandDrawing key={isl.x} {...isl} />
      ))}
      {links.map(({ i, x, y }) => {
        return (
          <g key={`d${i}`} transform={`translate(${x} ${y}) scale(1.2)`}>
            <Dish />
          </g>
        );
      })}
    </Scene>
  );
}

export const _unused = Rack;
