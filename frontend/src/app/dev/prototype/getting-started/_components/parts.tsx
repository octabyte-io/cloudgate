"use client";

import { Card } from "@/components/console/card";
import { Chip } from "@/components/console/chip";
import { CodeWell } from "@/components/console/code-well";
import { CopyButton } from "@/components/console/copy-button";
import { LinkButton } from "@/components/console/link-button";
import { Tabs } from "@/components/console/tabs";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import {
  AGENT_PROMPT,
  SUGGESTIONS,
  TEMPLATES,
  TERMINAL_COMMANDS,
  type Mode,
  type Step,
} from "./fixtures";

/** A step's mark: a tick when done, its number otherwise, ringed when it is next. */
export function StepMark({
  index,
  done,
  next,
}: {
  index: number;
  done: boolean;
  next: boolean;
}) {
  return (
    <span
      className={cn(
        "grid size-6 flex-none place-items-center rounded-pill border text-chip font-semibold",
        done && "border-ok-line bg-ok-tint text-ok",
        !done && next && "border-brand-line bg-brand-tint text-brand-tx",
        !done && !next && "border-line bg-panel-2 text-tx-3",
      )}
    >
      {done ? <Icon name="check" size={13} /> : index + 1}
      <span className="sr-only">{done ? "Done" : next ? "Next" : "To do"}</span>
    </span>
  );
}

/** One step as a row: mark, title, its sentence, and the button that opens its screen. */
export function StepRow({
  step,
  index,
  done,
  next,
  compact,
  children,
}: {
  children?: React.ReactNode;
  step: Step;
  index: number;
  done: boolean;
  next: boolean;
  compact?: boolean;
}) {
  return (
    <li className={cn(next && "bg-panel-2")}>
      <div className="flex items-start gap-3 px-4 py-3">
        <StepMark index={index} done={done} next={next} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "text-body font-medium",
                done ? "text-tx-3 line-through" : "text-tx",
              )}
            >
              {step.title}
            </span>
            {step.optional ? <Chip>Optional</Chip> : null}
          </div>
          {compact && !next ? null : (
            <p className="mt-0.5 text-ui text-tx-2">{step.line}</p>
          )}
        </div>
        {done || compact || children ? null : (
          <LinkButton
            href="#"
            size="sm"
            variant={next ? "pri" : "gh"}
            className="flex-none"
          >
            {step.action}
          </LinkButton>
        )}
      </div>
      {children ? <div className="px-4 pb-4 sm:pl-13">{children}</div> : null}
    </li>
  );
}

/**
 * The Server step's own body. Hosted: Buy first, the Closest suggestion picked,
 * your own machine the smaller link (Q3a). Self-hosted: this machine counts,
 * with the Same-machine warning beside it (Q5a).
 */
export function ServerOffer({ mode }: { mode: Mode }) {
  if (mode === "self") {
    return (
      <div className="grid gap-2 rounded-lg border border-warn-line bg-warn-tint p-3">
        <div className="flex items-center gap-2 text-ui font-medium text-tx">
          <Icon name="alert" size={15} className="text-warn" />
          Apps here share this machine with Cloudgate
        </div>
        <p className="text-ui text-tx-2">
          Add another Server so losing this one does not lose your apps too.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <div
        role="radiogroup"
        aria-label="Suggested servers"
        className="grid gap-2.5 sm:grid-cols-2"
      >
        {SUGGESTIONS.map((s) => (
          <div
            key={s.label}
            role="radio"
            aria-checked={s.picked}
            className={cn(
              "flex items-start gap-3 rounded-lg border p-3",
              s.picked
                ? "border-brand-line bg-brand-tint"
                : "border-line bg-panel",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid size-4 flex-none place-items-center rounded-pill border",
                s.picked ? "border-brand bg-brand" : "border-line-2 bg-panel",
              )}
            >
              {s.picked ? (
                <span className="size-1.5 rounded-pill bg-panel" />
              ) : null}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Chip>{s.label}</Chip>
                <span className="text-body font-medium text-tx">{s.place}</span>
              </div>
              <p className="mt-1 text-ui text-tx-2">{s.size}</p>
              <p className="text-ui font-medium text-tx">{s.price}</p>
            </div>
          </div>
        ))}
      </div>
      <div>
        <LinkButton href="#" variant="pri">
          Buy this server
        </LinkButton>
      </div>
      <p className="text-ui text-tx-2">
        Starts your 30-day free trial of Starter.{" "}
        <a
          href="#"
          className="text-brand-tx underline-offset-2 hover:underline"
        >
          Other places and sizes
        </a>{" "}
        ·{" "}
        <a
          href="#"
          className="text-brand-tx underline-offset-2 hover:underline"
        >
          Use my own machine
        </a>
      </p>
    </div>
  );
}

/** The deploy step's three ways, as tabs: a Template, the terminal, an AI agent. */
export function DeployWays({ defaultWay = "agent" }: { defaultWay?: string }) {
  return (
    <Tabs defaultValue={defaultWay}>
      <Tabs.Bar>
        <Tabs.Tab value="template">From a Template</Tabs.Tab>
        <Tabs.Tab value="terminal">From your terminal</Tabs.Tab>
        <Tabs.Tab value="agent">With your AI agent</Tabs.Tab>
      </Tabs.Bar>
      <Tabs.Panel value="template">
        <TemplateWay />
      </Tabs.Panel>
      <Tabs.Panel value="terminal">
        <TerminalWay />
      </Tabs.Panel>
      <Tabs.Panel value="agent">
        <AgentWay />
      </Tabs.Panel>
    </Tabs>
  );
}

export function TemplateWay() {
  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2.5">
        {TEMPLATES.map((t) => (
          <li
            key={t.id}
            className="flex items-center gap-2.5 rounded-lg border border-line bg-panel p-3"
          >
            <span className="grid size-8 flex-none place-items-center rounded-md bg-raise text-ui font-semibold text-tx-2">
              {t.name[0]}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-body font-medium text-tx">
                {t.name}
              </div>
              <div className="truncate text-meta text-tx-3">{t.line}</div>
            </div>
            <LinkButton href="#" size="sm">
              Deploy
            </LinkButton>
          </li>
        ))}
      </ul>
      <a
        href="#"
        className="text-ui text-brand-tx underline-offset-2 hover:underline"
      >
        Browse every Template
      </a>
    </div>
  );
}

export function TerminalWay() {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-ui text-tx-2">
          Run these in your app’s folder. Login opens your browser once.
        </p>
        <CopyButton value={TERMINAL_COMMANDS} label="commands" />
      </div>
      <CodeWell
        content={TERMINAL_COMMANDS}
        label="Commands to deploy from a terminal"
      />
    </div>
  );
}

export function AgentWay() {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-ui text-tx-2">
          Paste this into Claude Code, Cursor or Codex, in your app’s folder.
        </p>
        <CopyButton value={AGENT_PROMPT} label="prompt" />
      </div>
      <CodeWell content={AGENT_PROMPT} label="Prompt for an AI agent" />
      <p className="text-ui text-tx-2">
        Running apps already?{" "}
        <a
          href="#"
          className="text-brand-tx underline-offset-2 hover:underline"
        >
          Connect an Agent
        </a>{" "}
        to deploy, restart and read their health from your AI tool.
      </p>
    </div>
  );
}

/** The two home cards that are already there, as a quiet stand-in under the new part. */
export function HomeCards({ hasServer }: { hasServer: boolean }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(var(--spacing-tile),1fr))] gap-4.5">
      <Card>
        <Card.Header
          title="Servers"
          sub={hasServer ? "1 total · 1 reachable" : "0 total"}
        />
        <Card.Body className="text-ui text-tx-2">
          {hasServer
            ? "frankfurt-1"
            : "Add a Server for Cloudgate to deploy onto."}
        </Card.Body>
      </Card>
      <Card>
        <Card.Header title="Projects" sub="0 total" />
        <Card.Body className="text-ui text-tx-2">
          Create a Project for each product you ship.
        </Card.Body>
      </Card>
    </div>
  );
}
