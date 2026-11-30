/**
 * The text the Getting started deploy step's Terminal and AI agent tabs show
 * and copy (spec #205, #210).
 *
 * A pure function of the console's origin, as `connectSnippets` is, so the
 * test needs no DOM and the well and its copy button hold one string. The
 * origin is the one the operator reached the console on: it is the Instance
 * their terminal or agent can reach, and nothing reliably answers with a
 * configured public URL (`consoleOrigin` in `features/agents/connect-panel.tsx`).
 *
 * **The agent gets `--no-input`.** `deploy --new-project` asks nothing and
 * applies its own plan with no terminal (ADR-0080, amended), and `--no-input`
 * makes that explicit for a run nobody is watching: anything that would ask
 * is refused instead of waiting forever on a prompt. The person's own terminal
 * leaves it off, since they are there to answer.
 */

const INSTALL = "npm install -g @octabyte-io/cloudgate";

const login = (origin: string) => `cloudgate login --instance ${origin}`;

/** Install, log in to this Instance, and deploy `my-app` as a new Project. */
export function terminalCommands(origin: string): string {
  return [
    INSTALL,
    login(origin),
    "cd my-app",
    "cloudgate deploy --new-project my-app",
  ].join("\n");
}

/** The prompt to paste into Claude Code, Cursor or Codex, in the app's folder. */
export function agentPrompt(origin: string): string {
  return [
    "Deploy this app to Cloudgate.",
    `1. If \`cloudgate\` is not installed, run \`${INSTALL}\`.`,
    `2. Run \`${login(origin)}\` and wait while I approve the code in my browser.`,
    "3. Run `cloudgate deploy --new-project <this folder's name> --no-input`.",
    "4. Tell me the address it prints. If it fails, read `cloudgate logs --deployment <id>` and fix the build.",
  ].join("\n");
}
