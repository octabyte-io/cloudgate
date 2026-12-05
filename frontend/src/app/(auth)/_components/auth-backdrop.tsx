import {
  cloud,
  Globe,
  type Island,
  IslandDrawing,
  onEllipse,
  Satellite,
} from "./auth-backdrop-parts";

/**
 * The picture behind every auth screen: racks standing on floating cloud
 * islands, cabled together, above the rim of a wire planet with low clouds on
 * it, and an orbit running behind the islands with satellites on it.
 *
 * It replaced a gate come apart into floating blocks. The person who owns the
 * product liked that drawing's manner (the line art, the clouds and racks,
 * the glow) and not the gate, so this keeps the manner and draws a new scene:
 * the servers are in the clouds, and the clouds are in orbit.
 *
 * Line art in the theme's own tokens, so it follows light and dark without a
 * second drawing: strokes are `--line-2`, and anything that should hide what
 * is behind it (an island, a satellite, the planet, the rim clouds) is filled
 * with `--ground`. The brand colour is the glow behind the form, one light on
 * each island's first rack, and one satellite, so an operator's brand colour
 * reaches it too.
 *
 * Quiet on purpose. A mask thins the whole drawing behind the column the form
 * lives in, so the heading and lede that sit on it directly still read as text
 * and not as part of the drawing; nothing is placed in the column itself
 * between the sky and the planet's rim. It is decoration and nothing else:
 * `aria-hidden`, no pointer events, and nothing in it moves.
 *
 * Drawn on a 1440×900 stage, inside a canvas with sky above it and more sky
 * either side. The canvas is always as tall as the viewport and is cropped
 * only at its sides: a phone sees the planet's rim under the form, a laptop
 * the islands as well, and a wide monitor the islands placed out in the wings.
 */

const W = 1440;
const H = 900;
const CX = W / 2;

/** Sky above the stage. */
const HEADROOM = 70;
/** Sky either side of the stage, for screens wider than it. */
const WINGS = 1080;
const VIEW = {
  x: -WINGS,
  y: -HEADROOM,
  w: W + 2 * WINGS,
  h: H + HEADROOM,
};

/** The planet: only its cap shows, its top just under the form. */
const PLANET = { cx: CX, cy: 2090, r: 1440 };
const RIM = PLANET.cy - PLANET.r;

/** The orbit, wide and shallow, behind the islands. */
const ORBIT = { cx: CX, cy: 360, rx: 1100, ry: 230, rot: -4 };
/** Where the satellites ride it, in degrees; the fourth is the live one. */
const SATELLITES = [200, 238, 302, 340, 20, 160];

/** Two islands a side on the stage, and two more a side in the wings. */
const ISLANDS: Island[] = [
  {
    x: 40,
    y: 400,
    w: 300,
    racks: [
      { dx: 50, w: 96, h: 170 },
      { dx: 160, w: 76, h: 120 },
    ],
  },
  { x: 250, y: 170, w: 170, racks: [{ dx: 46, w: 70, h: 96 }] },
  {
    x: 1090,
    y: 440,
    w: 320,
    racks: [
      { dx: 60, w: 104, h: 190 },
      { dx: 180, w: 84, h: 136 },
    ],
  },
  { x: 1050, y: 160, w: 180, racks: [{ dx: 56, w: 70, h: 100 }] },
  { x: -640, y: 300, w: 260, racks: [{ dx: 60, w: 90, h: 150 }] },
  { x: -900, y: 120, w: 160, racks: [{ dx: 40, w: 66, h: 90 }] },
  {
    x: 1780,
    y: 330,
    w: 280,
    racks: [
      { dx: 50, w: 90, h: 140 },
      { dx: 160, w: 70, h: 100 },
    ],
  },
  { x: 2100, y: 140, w: 150, racks: [{ dx: 40, w: 64, h: 86 }] },
];

/** The cables from each small island down to the big one beside it. */
const CABLES = [
  [ISLANDS[1], ISLANDS[0]],
  [ISLANDS[3], ISLANDS[2]],
].map(([from, to]) => {
  const left = from.x < CX;
  const x1 = from.x + (left ? from.w - 50 : 60);
  const y1 = from.y + 40;
  const x2 = to.x + (left ? to.w - 100 : 100);
  const y2 = to.y - 50;
  return `M ${x1} ${y1} Q ${x1 + (left ? -60 : 20)} ${y2 + 20}, ${x2} ${y2}`;
});

/** Clouds on the planet's rim, filled so they hide it. */
const RIM_CLOUDS = [
  { x: 60, dy: 30, s: 0.9 },
  { x: -420, dy: 90, s: 0.8 },
  { x: 1080, dy: 40, s: 1 },
  { x: 1640, dy: 100, s: 0.75 },
  { x: 440, dy: 0, s: 0.55 },
  { x: 880, dy: 4, s: 0.5 },
];

/** A few points of light. */
const STARS: [number, number][] = [
  [260, 60],
  [520, 150],
  [610, 70],
  [870, 56],
  [930, 170],
  [1300, 90],
  [70, 300],
  [1380, 360],
  [-300, 40],
  [-700, 230],
  [1620, 40],
  [1960, 210],
  [-120, 160],
  [1800, 330],
  [400, 20],
  [1100, 30],
  [180, 120],
  [1240, 220],
  [-500, 90],
  [1700, 260],
  [-860, 40],
  [2200, 120],
  [40, 520],
  [1420, 500],
  [-260, 430],
  [1900, 480],
];

export function AuthBackdrop() {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      // As tall as the viewport, as wide as that makes it, centred: the sides
      // fall off a narrow screen and the planet never does. Below `hd` the
      // column is as wide as the screen, so the whole drawing steps back to
      // half strength there, where the mask alone would leave the orbit
      // crossing the heading.
      style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}
      className="pointer-events-none fixed inset-y-0 left-1/2 -z-10 h-full w-auto max-w-none -translate-x-1/2 text-line-2 max-hd:opacity-50"
    >
      <defs>
        <radialGradient id="auth-backdrop-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.16} />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
        </radialGradient>
        {/* Thinner behind the form column, full strength toward the edges. */}
        <radialGradient
          id="auth-backdrop-fade"
          cx={CX}
          cy={380}
          r={760}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fff" stopOpacity={0.4} />
          <stop offset="28%" stopColor="#fff" stopOpacity={0.5} />
          <stop offset="60%" stopColor="#fff" stopOpacity={1} />
        </radialGradient>
        <mask id="auth-backdrop-mask">
          <rect
            x={VIEW.x}
            y={VIEW.y}
            width={VIEW.w}
            height={VIEW.h}
            fill="url(#auth-backdrop-fade)"
          />
        </mask>
      </defs>

      <ellipse
        cx={CX}
        cy={430}
        rx={360}
        ry={300}
        fill="url(#auth-backdrop-glow)"
      />

      <g
        mask="url(#auth-backdrop-mask)"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {STARS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} />
        ))}

        {/* The orbit and its satellites, behind everything else. */}
        <ellipse
          cx={ORBIT.cx}
          cy={ORBIT.cy}
          rx={ORBIT.rx}
          ry={ORBIT.ry}
          transform={`rotate(${ORBIT.rot} ${ORBIT.cx} ${ORBIT.cy})`}
          strokeDasharray="3 8"
        />
        {SATELLITES.map((deg, i) => {
          const p = onEllipse(ORBIT, deg);
          return <Satellite key={deg} x={p.x} y={p.y} brand={i === 3} />;
        })}

        <g strokeDasharray="4 6">
          {CABLES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {ISLANDS.map((isl) => (
          <IslandDrawing key={isl.x} {...isl} />
        ))}

        <Globe
          cx={PLANET.cx}
          cy={PLANET.cy}
          r={PLANET.r}
          id="auth-backdrop-planet"
        />
        {RIM_CLOUDS.map((c) => (
          <path
            key={c.x}
            d={cloud(c.x, RIM + 40 + c.dy, c.s)}
            fill="var(--ground)"
          />
        ))}
      </g>
    </svg>
  );
}
