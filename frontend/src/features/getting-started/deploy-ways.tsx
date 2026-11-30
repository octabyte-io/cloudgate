import Link from "next/link";

import { CodeWell } from "@/components/console/code-well";
import { CopyButton } from "@/components/console/copy-button";
import { LinkButton } from "@/components/console/link-button";
import { Tabs } from "@/components/console/tabs";
import type { TemplateSummary } from "@/lib/api/endpoints/templates";
import { consoleOrigin } from "@/features/agents/connect-panel";
import { wizardHref } from "@/features/get-started/wizard-state";
import { useTemplateCatalogue } from "@/features/templates/use-templates";

import { agentPrompt, terminalCommands } from "./deploy-text";

/**
 * The opened "Deploy your first app" step (spec #205, #210; prototype
 * variant A's `DeployWays`): three ways as tabs, **the AI agent's first and
 * opened**, because it is the way that needs the least from the reader — one
 * paste, and their agent reports the address.
 *
 * The origin is read from `location`, as the Connect panel reads it. It is
 * read during render without a hydration mismatch because nothing here is
 * server-rendered: the card draws nothing until its read answers in the
 * browser.
 */
export function DeployWays() {
  const origin = consoleOrigin();
  return (
    <Tabs defaultValue="agent">
      <Tabs.Bar>
        <Tabs.Tab value="agent">With your AI agent</Tabs.Tab>
        <Tabs.Tab value="template">From a Template</Tabs.Tab>
        <Tabs.Tab value="terminal">From your terminal</Tabs.Tab>
      </Tabs.Bar>
      <Tabs.Panel value="agent" className="pt-3">
        <AgentWay prompt={agentPrompt(origin)} />
      </Tabs.Panel>
      <Tabs.Panel value="template" className="pt-3">
        <TemplateWay />
      </Tabs.Panel>
      <Tabs.Panel value="terminal" className="pt-3">
        <TerminalWay commands={terminalCommands(origin)} />
      </Tabs.Panel>
    </Tabs>
  );
}

/**
 * The Templates the step offers, in this order, when the catalogue has them:
 * each deploys with no value to fill in beyond its Domain, and each is a
 * different kind of app. A catalogue without them (a mirror, a private one)
 * fills the three from its own order, so the tiles are always real entries.
 */
const FEATURED = ["uptime-kuma", "n8n", "plausible"];

function featured(templates: TemplateSummary[]): TemplateSummary[] {
  const named = FEATURED.flatMap(
    (id) => templates.find((template) => template.id === id) ?? [],
  );
  const rest = templates.filter((template) => !FEATURED.includes(template.id));
  return [...named, ...rest].slice(0, 3);
}

/**
 * Three Templates, each opening the Get started wizard for it, and the whole
 * catalogue. While the catalogue is read, or when it cannot be (templates off
 * on this Instance, an unreachable catalogue), only Browse every Template is
 * shown: the Templates screen is where that state is said, with its reason.
 */
function TemplateWay() {
  const catalogue = useTemplateCatalogue();
  const templates = featured(catalogue.data?.templates ?? []);
  return (
    <div className="grid gap-3">
      {templates.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2.5">
          {templates.map((template) => (
            <li
              key={template.id}
              className="flex items-center gap-2.5 rounded-lg border border-line bg-panel p-3"
            >
              <span className="grid size-8 flex-none place-items-center rounded-md border border-line bg-panel-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- the backend's own logo, as `TemplateCard` draws it */}
                <img
                  src={template.logo}
                  alt=""
                  loading="lazy"
                  className="size-5 object-contain"
                />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-body font-medium text-tx">
                  {template.name}
                </div>
                <div className="truncate text-meta text-tx-3">
                  {template.description}
                </div>
              </div>
              <LinkButton
                href={wizardHref({ templateId: template.id })}
                size="sm"
                className="flex-none"
                aria-label={`Deploy ${template.name}`}
              >
                Deploy
              </LinkButton>
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        href="/templates"
        className="justify-self-start text-ui text-brand-tx underline-offset-2 hover:underline"
      >
        Browse every Template
      </Link>
    </div>
  );
}

function TerminalWay({ commands }: { commands: string }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-ui text-tx-2">
          Run these in your app’s folder. Login opens your browser once.
        </p>
        <CopyButton value={commands} label="commands" />
      </div>
      <CodeWell content={commands} label="Commands to deploy from a terminal" />
    </div>
  );
}

function AgentWay({ prompt }: { prompt: string }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-ui text-tx-2">
          Paste this into Claude Code, Cursor or Codex, in your app’s folder.
        </p>
        <CopyButton value={prompt} label="prompt" />
      </div>
      <CodeWell content={prompt} label="Prompt for an AI agent" />
      <p className="text-ui text-tx-2">
        Running apps already?{" "}
        <Link
          href="/settings/agents"
          className="text-brand-tx underline-offset-2 hover:underline"
        >
          Connect an Agent
        </Link>{" "}
        to deploy, restart and read their health from your AI tool.
      </p>
    </div>
  );
}
