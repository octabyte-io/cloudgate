/**
 * B: Survey. A measured sheet: a fine dot field every 16px, a hairline grid
 * every 128px, a ruler along the top and left edges with a brand tick where
 * the column's centre falls, and registration marks at the corners of the
 * form. Nothing pictorial; the precision is the character.
 *
 * The grid is anchored to the centre, so the column sits on a grid line at
 * every width. Prototype values; they would become tokens if this is chosen.
 */
const MINOR = 16;
const MAJOR = 128;

export function SurveyBackdrop() {
  const labels = Array.from({ length: 13 }, (_, i) => (i - 6) * MAJOR);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* The dot field, thinned behind the column. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(circle, var(--line) 1px, transparent 1.25px)`,
          backgroundSize: `${MINOR}px ${MINOR}px`,
          backgroundPosition: "center",
          maskImage:
            "radial-gradient(ellipse 340px 420px at 50% 50%, transparent 0%, black 100%)",
        }}
      />
      {/* The major grid. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)`,
          backgroundSize: `${MAJOR}px ${MAJOR}px`,
          backgroundPosition: `calc(50% + 0.5px) calc(50% + 0.5px)`,
          maskImage:
            "radial-gradient(ellipse 120% 100% at 50% 50%, black 40%, transparent 100%)",
        }}
      />
      {/* Rulers: a tick every 16px, a long one every 128. */}
      <div
        className="absolute inset-x-0 top-0 h-3 border-b border-line bg-ground"
        style={{
          backgroundImage: `linear-gradient(to right, var(--line-2) 1px, transparent 1px), linear-gradient(to right, var(--tx-4) 1px, transparent 1px)`,
          backgroundSize: `${MINOR}px 5px, ${MAJOR}px 12px`,
          backgroundPosition: "50% 100%, calc(50% + 0.5px) 100%",
          backgroundRepeat: "repeat-x",
        }}
      />
      <div
        className="absolute inset-y-0 left-0 w-3 border-r border-line bg-ground"
        style={{
          backgroundImage: `linear-gradient(to bottom, var(--line-2) 1px, transparent 1px), linear-gradient(to bottom, var(--tx-4) 1px, transparent 1px)`,
          backgroundSize: `5px ${MINOR}px, 12px ${MAJOR}px`,
          backgroundPosition: "100% 50%, 100% calc(50% + 0.5px)",
          backgroundRepeat: "repeat-y",
        }}
      />
      {/* Ruler figures, counted out from the centre. */}
      <div className="absolute top-3 left-1/2 h-4">
        {labels.map((x) => (
          <span
            key={x}
            className="absolute top-0.5 pl-1 font-mono text-tick text-tx-4 tabular-nums"
            style={{ left: x }}
          >
            {Math.abs(x)}
          </span>
        ))}
      </div>
      {/* Where the column's centre falls. */}
      <div className="absolute top-0 left-1/2 h-3 w-0.5 -translate-x-1/2 bg-brand" />
      <div className="absolute top-1/2 left-0 h-0.5 w-3 -translate-y-1/2 bg-brand" />
    </div>
  );
}

/** Registration marks at the four corners of whatever it wraps. */
export function SurveyFrame({ children }: { children: React.ReactNode }) {
  const corner =
    "pointer-events-none absolute size-4 border-brand-line";
  return (
    <div className="relative w-full max-w-auth">
      <span aria-hidden className={`${corner} -top-6 -left-6 border-t border-l`} />
      <span aria-hidden className={`${corner} -top-6 -right-6 border-t border-r`} />
      <span aria-hidden className={`${corner} -bottom-6 -left-6 border-b border-l`} />
      <span aria-hidden className={`${corner} -right-6 -bottom-6 border-r border-b`} />
      {children}
    </div>
  );
}
