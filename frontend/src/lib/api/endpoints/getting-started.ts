import { api } from "../client";
import type { InstanceMode } from "./settings";

/**
 * `getting-started/getting-started.controller.ts` — the Getting started
 * checklist of the active Organization (spec #205). Answered to an Owner or
 * Admin only; anyone else is refused.
 */

/**
 * The steps the backend answers, in the order the checklist shows them. The
 * Hosted instance answers five; a Self-hosted one adds the console domain and
 * email after Deploy (only to a caller who holds the Instance's authority,
 * whose they are), and the second Server last.
 */
export type GettingStartedStepId =
  | "server"
  | "deploy"
  | "console-domain"
  | "email"
  | "domain"
  | "invite"
  | "alerts"
  | "second-server";

export interface GettingStarted {
  mode: InstanceMode;
  /** Whether the caller dismissed it in this Organization. */
  dismissed: boolean;
  /** Each step and whether the Organization's own rows say it is done. */
  steps: { id: GettingStartedStepId; done: boolean }[];
}

export const gettingStartedApi = {
  findOne: () => api.get<GettingStarted>("/getting-started"),
  /** Hides it for the caller in this Organization. */
  dismiss: () => api.post<void>("/getting-started/dismiss"),
  /** Help & support's Show Getting started: undoes the caller's dismissal. */
  show: () => api.post<void>("/getting-started/show"),
};
