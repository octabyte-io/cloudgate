import { StatusPill } from "@/components/console/status-pill";
import type { Mark } from "@/lib/design/status";

/**
 * A subscription's status in Stripe's own word. The statuses Stripe documents
 * get a tone, so `past_due` reads as a problem at a glance; anything else stays
 * plain mono, because Stripe adds statuses and guessing a tone for an unknown
 * one would invent its meaning.
 */
const STRIPE_TONES: Record<string, Mark["tone"]> = {
  active: "ok",
  trialing: "info",
  past_due: "bad",
  unpaid: "bad",
  incomplete: "warn",
  paused: "warn",
  canceled: "mute",
  incomplete_expired: "mute",
};

const TONE_GLYPHS: Record<Mark["tone"], string> = {
  ok: "●",
  info: "●",
  warn: "○",
  bad: "✕",
  mute: "⊘",
};

export function StripeStatus({ status }: { status: string }) {
  const tone = STRIPE_TONES[status];
  if (!tone) return <span className="font-mono">{status}</span>;
  return (
    <StatusPill mark={{ glyph: TONE_GLYPHS[tone], tone, label: status }} />
  );
}
