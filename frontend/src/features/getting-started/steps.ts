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
  /** The words on the button that opens its screen. */
  action: string;
  href: string;
  icon: IconName;
};

const STEPS: Record<GettingStartedStepId, Omit<Step, "id">> = {
  server: {
    title: "Get a Server",
    line: "Buy one from Cloudgate, or add a machine you already have.",
    action: "Buy a server",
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
    line: "Email, Slack or Discord when an app goes down or a deploy fails.",
    action: "Set up alerts",
    href: "/settings/notifications",
    icon: "alert",
  },
};

/**
 * A Self-hosted instance has no Bought Server to offer, so its Server step
 * adds a machine instead. Its own steps come with the Self-hosted checklist.
 */
const SELF_HOSTED_SERVER: Partial<Step> = {
  line: "Add a machine Cloudgate can reach over SSH.",
  action: "Add a Server",
  href: "/servers",
};

export type Checklist = {
  steps: (Step & { done: boolean })[];
  /** The first step not done, which is opened in place; null once all are. */
  next: GettingStartedStepId | null;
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
    done,
  }));
  const next = steps.find((step) => !step.done)?.id ?? null;
  return {
    steps,
    next,
    doneCount: steps.filter((step) => step.done).length,
    total: steps.length,
    shown: !read.dismissed && next !== null,
  };
}
