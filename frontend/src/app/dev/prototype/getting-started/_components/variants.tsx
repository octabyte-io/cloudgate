"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/console/card";
import { Meter } from "@/components/console/meter";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import {
  doneFor,
  stepsFor,
  type Mode,
  type Moment,
  type Step,
} from "./fixtures";
import { Frame, organizationRail } from "./frame";
import {
  AgentWay,
  DeployWays,
  HomeCards,
  ServerOffer,
  StepMark,
  StepRow,
  TemplateWay,
  TerminalWay,
} from "./parts";

export type VariantProps = { mode: Mode; moment: Moment };

function useChecklist({ mode, moment }: VariantProps) {
  const steps = stepsFor(mode);
  const done = doneFor(mode, moment);
  const next = steps.find((s) => !done.has(s.id)) ?? steps[0];
  const required = steps.filter((s) => !s.optional);
  const doneCount = required.filter((s) => done.has(s.id)).length;
  return { steps, done, next, doneCount, total: required.length };
}

/** What the next step opens into, inside the checklist. */
function NextBody({ step, mode }: { step: Step; mode: Mode }) {
  if (step.id === "server") return <ServerOffer mode={mode} />;
  if (step.id === "deploy") return <DeployWays />;
  return null;
}

function Dismiss() {
  return (
    <Button variant="qt" size="sm">
      Dismiss
    </Button>
  );
}

function HomeShell({
  children,
  hasServer,
}: {
  children: React.ReactNode;
  hasServer: boolean;
}) {
  return (
    <Frame
      rail={organizationRail("Organization home")}
      crumb="Organization home"
    >
      <div className="mx-auto grid max-w-col gap-4.5 px-4 py-6 sm:px-6">
        <div className="flex h-ctl items-center gap-2 rounded-lg border border-line bg-panel px-3 text-ui text-tx-3">
          <Icon name="search" size={15} />
          Search Projects, Services and Servers
        </div>
        {children}
        <HomeCards hasServer={hasServer} />
      </div>
    </Frame>
  );
}

/**
 * A · One checklist card on top. Every step is a row; the next one is opened
 * in place, so the Server offer or the three deploy ways sit right under it.
 */
export function VariantA(props: VariantProps) {
  const { steps, done, next, doneCount, total } = useChecklist(props);
  return (
    <HomeShell hasServer={done.has("server")}>
      <Card>
        <Card.Header
          headingLevel={2}
          title="Getting started"
          sub={`${doneCount} of ${total} done`}
          actions={<Dismiss />}
        />
        <div className="px-4 pt-3">
          <Meter
            label="Progress"
            value={`${doneCount} of ${total}`}
            percent={(doneCount / total) * 100}
          />
        </div>
        <ol className="mt-2 divide-y divide-line border-t border-line">
          {steps.map((step, index) => (
            <StepRow
              key={step.id}
              step={step}
              index={index}
              done={done.has(step.id)}
              next={step.id === next.id}
            >
              {step.id === next.id ? (
                <NextBody step={step} mode={props.mode} />
              ) : null}
            </StepRow>
          ))}
        </ol>
      </Card>
    </HomeShell>
  );
}

/**
 * B · The checklist as a narrow column beside the home, and the next step's
 * work as its own card in the main column. The list stays short; the work
 * gets the width.
 */
export function VariantB(props: VariantProps) {
  const { steps, done, next, doneCount, total } = useChecklist(props);
  return (
    <Frame
      rail={organizationRail("Organization home")}
      crumb="Organization home"
    >
      <div className="mx-auto grid max-w-col gap-4.5 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="grid min-w-0 content-start gap-4.5">
          <div className="flex h-ctl items-center gap-2 rounded-lg border border-line bg-panel px-3 text-ui text-tx-3">
            <Icon name="search" size={15} />
            Search Projects, Services and Servers
          </div>
          <Card>
            <Card.Header
              headingLevel={2}
              title={`Next: ${next.title}`}
              sub={next.line}
            />
            <Card.Body>
              <NextBody step={next} mode={props.mode} />
            </Card.Body>
          </Card>
          <HomeCards hasServer={done.has("server")} />
        </div>
        <Card className="content-start self-start">
          <Card.Header
            title="Getting started"
            sub={`${doneCount} of ${total} done`}
            actions={<Dismiss />}
          />
          <ol className="divide-y divide-line">
            {steps.map((step, index) => (
              <StepRow
                key={step.id}
                step={step}
                index={index}
                done={done.has(step.id)}
                next={step.id === next.id}
                compact
              />
            ))}
          </ol>
        </Card>
      </div>
    </Frame>
  );
}

/**
 * C · Only the next step, big. Its ways side by side as cards rather than
 * tabs, and the whole list as a strip of marks above, opened on demand.
 */
export function VariantC(props: VariantProps) {
  const { steps, done, next, doneCount, total } = useChecklist(props);
  return (
    <HomeShell hasServer={done.has("server")}>
      <Card>
        <Card.Header
          headingLevel={2}
          title="Getting started"
          sub={`${doneCount} of ${total} done`}
          actions={<Dismiss />}
        />
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-4 py-2.5">
          {steps.map((step, index) => {
            const isDone = done.has(step.id);
            const isNext = step.id === next.id;
            return (
              <span
                key={step.id}
                className={cn(
                  "flex flex-none items-center gap-1.5 rounded-md px-2 py-1 text-ui",
                  isNext ? "bg-panel-2 font-medium text-tx" : "text-tx-3",
                )}
              >
                <StepMark index={index} done={isDone} next={isNext} />
                {step.title}
              </span>
            );
          })}
        </div>
        <Card.Body className="grid gap-3">
          <div>
            <h3 className="text-sect font-semibold text-tx">{next.title}</h3>
            <p className="mt-0.5 text-ui text-tx-2">{next.line}</p>
          </div>
          {next.id === "deploy" ? (
            <div className="grid gap-3 lg:grid-cols-3">
              <Way title="From a Template" icon="book">
                <TemplateWay />
              </Way>
              <Way title="From your terminal" icon="term">
                <TerminalWay />
              </Way>
              <Way title="With your AI agent" icon="spark">
                <AgentWay />
              </Way>
            </div>
          ) : (
            <NextBody step={next} mode={props.mode} />
          )}
        </Card.Body>
      </Card>
    </HomeShell>
  );
}

function Way({
  title,
  icon,
  children,
}: {
  title: string;
  icon: "book" | "term" | "spark";
  children: React.ReactNode;
}) {
  return (
    <section className="grid min-w-0 content-start gap-2.5 rounded-lg border border-line bg-panel p-3">
      <h4 className="flex items-center gap-2 text-body font-medium text-tx">
        <Icon name={icon} size={15} className="text-tx-3" />
        {title}
      </h4>
      {children}
    </section>
  );
}
