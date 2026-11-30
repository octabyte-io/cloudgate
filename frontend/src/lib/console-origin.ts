/**
 * The console's origin, which is the MCP endpoint's origin too (ADR-0025).
 *
 * Read from `location` rather than a configured public URL for the reason
 * `invitationLink` gives: nothing reliably answers with one, and the origin the
 * operator reached the console on is the one their client can reach.
 */
export function consoleOrigin(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}
