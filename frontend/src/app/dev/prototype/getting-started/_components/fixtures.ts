import type { IconName } from "@/lib/design/icons";

/** The stand-in Organization the prototype's shell names. */
export const ORGANIZATION = "Harbor Labs";

/** The console origin the copied commands name. A fixture, never read from `location`. */
export const ORIGIN = "https://cloudgate.octabyte.app";

export type Mode = "hosted" | "self";

/** Where the Organization is: nothing yet, or a Server and nothing deployed. */
export type Moment = "server" | "deploy";

export type StepId =
  | "server"
  | "deploy"
  | "console-domain"
  | "email"
  | "domain"
  | "invite"
  | "alerts"
  | "second-server";

export type Step = {
  id: StepId;
  title: string;
  /** One sentence: what doing it gets you. */
  line: string;
  /** The screen it opens, in words, for the step's button. */
  action: string;
  icon: IconName;
  optional?: boolean;
};

const SERVER_HOSTED: Step = {
  id: "server",
  title: "Get a Server",
  line: "Buy one from Cloudgate, or add a machine you already have.",
  action: "Buy a server",
  icon: "hdd",
};

const SERVER_SELF: Step = {
  id: "server",
  title: "Get a Server",
  line: "This machine is ready to deploy onto.",
  action: "Add a Server",
  icon: "hdd",
};

const DEPLOY: Step = {
  id: "deploy",
  title: "Deploy your first app",
  line: "From a Template, your terminal, or your AI agent.",
  action: "Deploy an app",
  icon: "rocket",
};

const DOMAIN: Step = {
  id: "domain",
  title: "Add your own domain",
  line: "Point app.example.com at your app, with HTTPS.",
  action: "Add a domain",
  icon: "globe",
};

const INVITE: Step = {
  id: "invite",
  title: "Invite a teammate",
  line: "Give someone their own sign-in and a role.",
  action: "Invite",
  icon: "users",
};

const ALERTS: Step = {
  id: "alerts",
  title: "Get alerts when something breaks",
  line: "Email, Slack or Discord when an app goes down or a deploy fails.",
  action: "Set up alerts",
  icon: "alert",
};

const CONSOLE_DOMAIN: Step = {
  id: "console-domain",
  title: "Set the console domain and HTTPS",
  line: "Reach this console at a name of your own instead of its IP address.",
  action: "Open Instance settings",
  icon: "shield",
};

const EMAIL: Step = {
  id: "email",
  title: "Set up email",
  line: "Needed for invitations and password resets.",
  action: "Show the settings",
  icon: "mail",
};

const SECOND_SERVER: Step = {
  id: "second-server",
  title: "Add a second Server",
  line: "Keep your apps apart from Cloudgate's own machine.",
  action: "Add a Server",
  icon: "server",
  optional: true,
};

export function stepsFor(mode: Mode): Step[] {
  return mode === "hosted"
    ? [SERVER_HOSTED, DEPLOY, DOMAIN, INVITE, ALERTS]
    : [
        SERVER_SELF,
        DEPLOY,
        CONSOLE_DOMAIN,
        EMAIL,
        DOMAIN,
        INVITE,
        ALERTS,
        SECOND_SERVER,
      ];
}

/**
 * Which steps are done. On a Self-hosted instance the platform host counts as
 * a Server from the first sign-in (Q5a), so "server" is done in both moments.
 */
export function doneFor(mode: Mode, moment: Moment): Set<StepId> {
  if (mode === "self") return new Set<StepId>(["server"]);
  return moment === "deploy" ? new Set<StepId>(["server"]) : new Set();
}

/** The Closest suggestion the Buy form would open with. Fixture figures. */
/** Closest and Cheapest, as the Buy form would open with them. Fixture figures. */
export const SUGGESTIONS = [
  {
    label: "Cheapest",
    place: "Helsinki",
    size: "Arm · 2 cores · 4 GB · 40 GB",
    price: "4.40 USD a month",
    picked: true,
  },
  {
    label: "Closest",
    place: "Frankfurt",
    size: "Standard · 2 cores · 4 GB · 40 GB",
    price: "6.20 USD a month",
    picked: false,
  },
];

export const TEMPLATES = [
  {
    id: "uptime-kuma",
    name: "Uptime Kuma",
    line: "Status pages and uptime checks",
  },
  { id: "n8n", name: "n8n", line: "Workflow automation" },
  { id: "plausible", name: "Plausible", line: "Privacy-friendly analytics" },
];

export const TERMINAL_COMMANDS = [
  "npm install -g @octabyte-io/cloudgate",
  `cloudgate login --instance ${ORIGIN}`,
  "cd my-app",
  "cloudgate deploy --new-project my-app",
].join("\n");

export const AGENT_PROMPT = [
  "Deploy this app to Cloudgate.",
  "1. If `cloudgate` is not installed, run `npm install -g @octabyte-io/cloudgate`.",
  `2. Run \`cloudgate login --instance ${ORIGIN}\` and wait while I approve the code in my browser.`,
  "3. Run `cloudgate deploy --new-project <this folder's name> --no-input`.",
  "4. Tell me the address it prints. If it fails, read `cloudgate logs --deployment <id>` and fix the build.",
].join("\n");
