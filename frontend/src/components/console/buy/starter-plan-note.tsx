import type { TodayView } from "@/lib/api/endpoints/bought-servers";
import { starterPlanNote } from "@/lib/buy/buy-charges";

import { BuyNote } from "./buy-note";

/**
 * The plan a Buy with no plan starts, said before Buy is pressed: Starter,
 * in its Free trial when available, and what it costs from when. Nothing
 * once the Organization holds a plan. Shared by the Buy summary and the
 * Getting started Server step, so both say the same.
 */
export function StarterPlanNote({ today }: { today: TodayView }) {
  const note = starterPlanNote(today);
  if (!note) return null;
  return (
    <BuyNote tone="info" className="animate-fade">
      <strong className="font-semibold">{note.title}.</strong> {note.body}
    </BuyNote>
  );
}
