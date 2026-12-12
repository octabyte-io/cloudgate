import { settingsTabHref, INSTANCE_TABS } from "@/lib/settings/tabs";
import type {
  GettingStarted,
  GettingStartedStepId,
} from "@/lib/api/endpoints/getting-started";
import type { IconName } from "@/lib/design/icons";

/**
 * What each Getting started step says and opens (spec #205, prototype
 * variant A). Whether it is done is the backend's, from the Organization's
 * own rows; this is only the words and the screen.
 */
export type Step = {
  id: GettingStartedStepId;
  title: string;
  /** One sentence: what doing it gets you. */
  line: string;
  /**
   * The words on the button that opens its screen, and the screen. A step
   * with no screen in the console (email is install configuration) has none.
   */
  action?: string;
  href?: string;
  icon: IconName;
  /** Never counted in N of M, and never the next step. */
  optional?: boolean;
};

const STEPS: Record<GettingStartedStepId, Omit<Step, "id">> = {
  server: {
    title: "Get a Server",
    line: "Buy one from Cloudgate, or add a machine you already have.",
    action: "Buy a Server",
    href: "/servers/buy",
    icon: "hdd",
  },
  deploy: {
    title: "Deploy your first app",
    line: "From a Template, your terminal, or your AI agent.",
    action: "Deploy an app",
    href: "/templates",
    icon: "rocket",
  },
  domain: {
    title: "Add your own domain",
    line: "Point app.example.com at your app, with HTTPS.",
    action: "Add a domain",
    // A Domain belongs to a Service, and the read names none, so this opens
    // the Projects that hold them.
    href: "/projects",
    icon: "globe",
  },
  invite: {
    title: "Invite a teammate",
    line: "Give someone their own sign-in and a role.",
    action: "Invite",
    href: "/settings/members",
    icon: "users",
  },
  alerts: {
    title: "Get alerts when something breaks",
    line: "Email, Slack or Discord when a Service goes down or a deploy fails.",
    action: "Set up alerts",
    href: "/settings/notifications",
    icon: "alert",
  },
  "console-domain": {
    title: "Set the console domain and HTTPS",
    line: "Reach this console at a name of your own instead of its IP address.",
    action: "Open Instance settings",
    href: settingsTabHref("instance", INSTANCE_TABS.address),
    icon: "shield",
  },
  email: {
    title: "Set up email",
    // The yes or no the backend answers; the card adds the settings to the
    // "no" (`MailSettings`).
    line: "This Instance cannot send email yet, so invitations and password resets are not emailed.",
    icon: "mail",
  },
  "second-server": {
    title: "Add a second Server",
    line: "Keep your Services apart from Cloudgate's own machine.",
    action: "Add a Server",
    href: "/servers",
    icon: "server",
    optional: true,
  },
};

/**
 * On a Self-hosted instance the platform host is the Server from the first
 * sign-in, so the step is done and says so; the card puts the Same-machine
 * warning beside it.
 */
const SELF_HOSTED_SERVER: Partial<Step> = {
  line: "This machine is ready to deploy onto.",
  action: "Add a Server",
  href: "/servers",
};

/** The email step once the backend says this Instance can send email. */
const EMAIL_SET: Partial<Step> = { line: "This Instance can send email." };

export type Checklist = {
  mode: GettingStarted["mode"];
  steps: (Step & { done: boolean })[];
  /**
   * The first required step not done, which is opened in place; null once
   * all are. An optional step is never next.
   */
  next: GettingStartedStepId | null;
  /** Required steps only: an optional step is never counted in N of M. */
  doneCount: number;
  total: number;
  /** Whether the card is on the home at all: not dismissed, and not finished. */
  shown: boolean;
};

/** The checklist the card draws, from `GET /getting-started`. */
export function checklistOf(read: GettingStarted): Checklist {
  const steps = read.steps.map(({ id, done }) => ({
    id,
    ...STEPS[id],
    ...(id === "server" && read.mode === "self-hosted"
      ? SELF_HOSTED_SERVER
      : {}),
    ...(id === "email" && done ? EMAIL_SET : {}),
    done,
  }));
  const required = steps.filter((step) => !step.optional);
  const next = required.find((step) => !step.done)?.id ?? null;
  return {
    mode: read.mode,
    steps,
    next,
    doneCount: required.filter((step) => step.done).length,
    total: required.length,
    shown: !read.dismissed && next !== null,
  };
}
