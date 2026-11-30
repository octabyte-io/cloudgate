import { formatDay } from "@/lib/api/endpoints/billing";
import type { TodayView } from "@/lib/api/endpoints/bought-servers";

import { wholeUsd } from "./buy-model";

/**
 * What a Buy says it charges, in words: the Today box's sentence, why an
 * Add-on comes with it, and why Buy is held until the terms are ticked.
 * Shared by the Buy screen's summary and the Getting started checklist's
 * Server step, so both say the same.
 */

export const TICK_TERMS = "Tick the box to accept the terms.";

/** US cents as dollars and cents: `$15.20`. */
export function centsUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Why an Add-on is in the summary: the Server count is full. */
export function addOnNote(today: TodayView): string {
  const addOn = today.addOn;
  if (!addOn) return "";
  const added =
    addOn.quantity === 1
      ? "an Add-on is added with this one"
      : `${addOn.quantity} Add-ons are added with this one`;
  const when =
    today.state === "trial" || today.state === "start-trial"
      ? "Like the plan, it costs nothing until the Free trial ends."
      : "It is part of today's charge.";
  return `Your Server count is full, so ${added} (room for 1 more Server, ${wholeUsd(addOn.monthlyCents / 100)}/month each). ${when}`;
}

/** The day of a Unix time in seconds. */
function day(seconds: number): string {
  return formatDay(new Date(seconds * 1000));
}

/** The Today box's sentence, for each plan state. */
export function todayText(today: TodayView): string {
  const monthly = centsUsd(today.monthly);
  const plan = today.plan?.name ?? "Starter";
  const to = today.to ?? today.from;
  switch (today.state) {
    case "plan":
      return `${
        today.to !== null
          ? `For ${day(today.from)} to ${day(today.to)}, when your plan renews. `
          : ""
      }Then ${monthly} a month more.`;
    case "trial":
      return `The Free trial covers your plan, not the Server, so the Server is charged on its own invoice for ${day(today.from)} to ${day(to)}, when the trial ends. Then it joins your plan's monthly invoice at ${monthly} a month.`;
    case "start-trial":
      return `Starts the ${plan} Free trial, free until ${day(to)}. The trial covers ${plan}, not the Server, so the Server is charged today to the trial's end. Then ${monthly} a month.`;
    case "start-plan":
      return `${plan} (${centsUsd(today.plan?.todayCents ?? 0)}) and the Server are both paid today, for the month ahead. Then ${monthly} a month more for the Server.`;
  }
}
