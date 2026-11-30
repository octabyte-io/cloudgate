import { describe, expect, it } from "vitest";

import { agentPrompt, terminalCommands } from "./deploy-text";

/**
 * What the deploy step's Terminal and AI agent tabs copy, as
 * `connect-snippets.test.ts` checks the Connect snippets: a pure function of
 * the console's origin, each expected line written out here from the CLI's
 * own help (`cli/src/commands/login.ts`, `cli/src/commands/deploy.ts`) rather
 * than imported (§1.7).
 */

const ORIGIN = "https://console.example.com";

describe("terminalCommands", () => {
  it("installs the CLI, logs in to this console's origin and deploys the folder as a new Project", () => {
    expect(terminalCommands(ORIGIN).split("\n")).toEqual([
      "npm install -g @octabyte-io/cloudgate",
      "cloudgate login --instance https://console.example.com",
      "cd my-app",
      "cloudgate deploy --new-project my-app",
    ]);
  });

  it("names the origin it is given", () => {
    expect(terminalCommands("http://10.0.0.5:3000")).toContain(
      "cloudgate login --instance http://10.0.0.5:3000\n",
    );
  });
});

describe("agentPrompt", () => {
  it("has the agent install, log in to this console's origin, deploy with --new-project --no-input and report the address", () => {
    expect(agentPrompt(ORIGIN).split("\n")).toEqual([
      "Deploy this app to Cloudgate.",
      "1. If `cloudgate` is not installed, run `npm install -g @octabyte-io/cloudgate`.",
      "2. Run `cloudgate login --instance https://console.example.com` and wait while I approve the code in my browser.",
      "3. Run `cloudgate deploy --new-project <this folder's name> --no-input`.",
      "4. Tell me the address it prints. If it fails, read `cloudgate logs --deployment <id>` and fix the build.",
    ]);
  });

  it("names the origin it is given", () => {
    expect(agentPrompt("http://10.0.0.5:3000")).toContain(
      "`cloudgate login --instance http://10.0.0.5:3000`",
    );
  });
});
