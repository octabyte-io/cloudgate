/**
 * D: Trail. The door splits: on a wide screen the left half is a log well
 * replaying one Deployment from push to running, in the well's own tokens
 * (near-black in both themes, as every log in the console is). The form keeps
 * the right half on `--ground`. Below `cols` the pane is gone and the door is
 * plain. Static: nothing streams or moves. Prototype copy.
 */
const STEPS: [string, string, "ok" | "hl" | "ts"][] = [
  ["09:41:02", "Deployment queued · api · production", "ts"],
  ["09:41:03", "Cloning github.com/acme/api @ main 4f2a1c9", "ts"],
  ["09:41:05", "Building with Nixpacks", "ts"],
  ["09:41:19", "  #7 [build 4/6] RUN pnpm install --frozen-lockfile", "ts"],
  ["09:41:33", "  #9 [build 6/6] RUN pnpm build", "ts"],
  ["09:41:48", "Image built · 182 MB", "ok"],
  ["09:41:49", "Pushing to registry.acme.internal/api:4f2a1c9", "ts"],
  ["09:41:56", "Starting on fra-1 (2 replicas)", "ts"],
  ["09:42:04", "Health check GET /healthz → 200", "ok"],
  ["09:42:05", "Routing api.acme.com → api:3000", "ts"],
  ["09:42:05", "Running", "hl"],
];

export function TrailPane() {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden border-r border-line bg-well cols:flex cols:flex-col cols:justify-center"
    >
      <div className="relative mx-auto w-full max-w-lede px-pad">
        <div className="mb-5 flex items-center gap-2 text-ui text-well-ts">
          <span className="size-2 rounded-pill bg-well-ok" />
          <span className="text-well-tx">api</span>
          <span>· production · 4f2a1c9 · 1m 03s</span>
        </div>
        <ol className="grid gap-1.5 font-mono text-meta">
          {STEPS.map(([t, line, tone], i) => (
            <li key={i} className="flex gap-4 whitespace-pre">
              <span className="text-well-ts tabular-nums">{t}</span>
              <span
                className={
                  tone === "ok"
                    ? "text-well-ok"
                    : tone === "hl"
                      ? "text-well-hl"
                      : "text-well-tx"
                }
              >
                {line}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {/* The log runs off the top and bottom rather than stopping. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, var(--well) 0%, transparent 22%, transparent 78%, var(--well) 100%)",
        }}
      />
    </aside>
  );
}
