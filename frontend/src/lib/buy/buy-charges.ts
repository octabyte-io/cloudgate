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
      // What the plan is and costs is `starterPlanNote`'s, beside this.
      return `The Server is charged today, to ${day(to)} when the Free trial ends: the trial covers the ${plan} plan, not the Server. Then ${monthly} a month.`;
    case "start-plan":
      return `The ${plan} plan (${centsUsd(today.plan?.todayCents ?? 0)}) and the Server are both paid today, for the month ahead. Then ${monthly} a month more for the Server.`;
  }
}

/**
 * How many days the Free trial a Buy starts runs, from the dates the Today
 * answer gives (Stripe's own count); null when the Buy starts none.
 */
export function trialDaysOf(today: TodayView): number | null {
  if (today.state !== "start-trial" || today.to === null) return null;
  return Math.round((today.to - today.from) / (24 * 60 * 60));
}

/**
 * Why a Buy with no plan also starts one, for the note above the Today box
 * (the Buy screen, the wizard and the Getting started Server step): a
 * first-time buyer thinks they are buying a Server only, and Checkout then
 * shows a plan as well. ADR-0054 allows no Server without a plan, so Buy
 * starts Starter, in its Free trial when the Organization and the person
 * are eligible. Null once there is a plan.
 *
 * The cancel rule `TrialTerms` gives is left out on purpose: cancelling the
 * plan is a lapse, and a lapse deletes Bought Servers (ADR-0071), so "pay
 * nothing" would mislead here.
 */
export function starterPlanNote(
  today: TodayView,
): { title: string; lines: string[] } | null {
  if (!today.plan) return null;
  // Always "the Starter plan", never "Starter" alone: buyers read a bare
  // "Starter is free" as something other than the plan.
  const plan = `the ${today.plan.name} plan`;
  const Plan = `The ${today.plan.name} plan`;
  const price = wholeUsd(today.plan.monthlyCents / 100);
  const title = `Buying this Server also starts ${plan}`;
  const what = `You need a plan to use any Server on Cloudgate. ${Plan} covers up to 3 Servers and 3 Cloud Environments.`;
  // The Server is its own purchase, and buying it here is optional: a
  // machine from anywhere, added with Add a Server, works the same.
  const server =
    "The Server is a separate purchase. You can deploy as many apps on it as you like. You don't have to buy it here: a server from any provider can be connected to Cloudgate and works the same way.";
  if (today.state === "start-trial" && today.to !== null) {
    const days = trialDaysOf(today);
    return {
      title,
      lines: [
        what,
        `${Plan} is free for ${days} days, until ${day(today.to)}. After that, it's ${price} a month.`,
        `There's one free trial per person and per card. If your card has had one, ${plan} is charged today.`,
        server,
      ],
    };
  }
  return {
    title,
    lines: [
      what,
      `Your Organization has already had its free trial, so ${plan} is ${price} a month, starting today.`,
      server,
    ],
  };
}
