import { useState } from "react";

import { Card } from "@/components/console/card";
import { Chip } from "@/components/console/chip";
import { LinkButton } from "@/components/console/link-button";
import { Meter } from "@/components/console/meter";
import { SupportLine } from "@/components/console/support-line";
import { toast } from "@/components/console/toast";
import { useArrival } from "@/components/console/use-arrival";
import { Button } from "@/components/ui/button";
import {
  useDismissGettingStarted,
  useGettingStarted,
} from "@/lib/api/use-getting-started";
import type { InstanceMode } from "@/lib/api/endpoints/settings";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import { DeployWays } from "./deploy-ways";
import { StepNote } from "./step-notes";
import { ServerOffer } from "./server-offer";
import { checklistOf, type Step } from "./steps";

/**
 * The **Getting started checklist** on top of the Organization home (spec
 * #205, prototype variant A): one card, a row per step, the next undone step
 * opened in place and the only one with the primary button.
 *
 * Renders nothing until the read answers, and nothing when it is refused,
 * dismissed or finished: it is the only onboarding, and never stands between
 * the operator and the rest of the home. No `"use client"`: the home that
 * renders it is the entry point.
 *
 * The next step is highlighted here, and opens into its own body under its
 * row where it has one: on the Hosted instance, the Server step's offer
 * (#209), and on either instance the deploy step's three ways (#210).
 * `onAddServer` is the home's own Add a Server, which that offer's "Use my
 * own machine" opens.
 */
export function GettingStartedCard({
  onAddServer,
  className,
}: {
  onAddServer: () => void;
  /** Layout from the page it sits on: the home spaces it from the cards below. */
  className?: string;
}) {
  const read = useGettingStarted();
  const dismiss = useDismissGettingStarted();
  // The card is drawn only once its read answers, so on a first visit it
  // arrives above cards that are already on screen. It rises into that
  // place rather than appearing in it; over cached data it is just there.
  const arrival = useArrival(read.isPending);
  if (!read.data) return null;
  const { mode, steps, next, doneCount, total, shown } = checklistOf(read.data);
  if (!shown) return null;

  return (
    <Card className={cn(arrival, className)}>
      <Card.Header
        headingLevel={2}
        title="Getting started"
        sub={`${doneCount} of ${total} done`}
        actions={
          <Button
            variant="qt"
            size="sm"
            disabled={dismiss.isPending}
            onClick={() =>
              dismiss.mutate(undefined, {
                onError: (error) => toast.error(error),
              })
            }
          >
            Dismiss
          </Button>
        }
      >
        {/* Under the title, inside the header's band: the subtitle already
            says "N of M done", so the bar is the picture of it and nothing
            more. */}
        <Meter
          label="Progress"
          value={`${doneCount} of ${total}`}
          percent={(doneCount / total) * 100}
          hideLabel
          className="order-last mt-1 basis-full"
        />
      </Card.Header>
      <ol className="divide-y divide-line">
        {steps.map((step, index) => (
          <StepRow
            key={step.id}
            step={step}
            index={index}
            done={step.done}
            next={step.id === next}
            mode={mode}
          >
            {/* One expression, never two siblings: two would be an array,
                which is truthy, and would take every row's button away. */}
            {step.id !== next ? null : step.id === "server" &&
              mode === "hosted" ? (
              <ServerOffer onUseOwnMachine={onAddServer} />
            ) : step.id === "deploy" ? (
              <DeployWays />
            ) : null}
          </StepRow>
        ))}
      </ol>
      <Card.Footer>
        <SupportLine />
      </Card.Footer>
    </Card>
  );
}

/** A step's mark: a tick when done, its number otherwise, ringed when it is next. */
function StepMark({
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
        // Colours only, over 200ms: a step that the poll finds done, or that
        // becomes next, changes in place rather than snapping.
        "grid size-6 flex-none place-items-center rounded-pill border text-chip font-semibold transition-colors duration-200 ease-out-strong",
        done && "border-ok-line bg-ok-tint text-ok",
        !done && next && "border-brand bg-brand text-primary-foreground",
        !done && !next && "border-line bg-panel-2 text-tx-3",
      )}
    >
      {done ? <Icon name="check" size={13} /> : index + 1}
      <span className="sr-only">{done ? "Done" : next ? "Next" : "To do"}</span>
    </span>
  );
}

/**
 * One step as a row: mark, title, its sentence, and the button that opens
 * its screen. A done step keeps its row, struck through, with nothing to
 * press; the next one is `aria-current="step"`, and its button the primary.
 * An optional step carries an Optional chip. A Self-hosted step's note
 * (`StepNote`) sits under its sentence, done or not.
 * A step opened into a body of its own (`children`) has that body's
 * actions instead of the button.
 */
function StepRow({
  step,
  index,
  done,
  next,
  mode,
  children,
}: {
  step: Step;
  index: number;
  done: boolean;
  next: boolean;
  mode: InstanceMode;
  children?: React.ReactNode;
}) {
  const variant = next ? "pri" : "gh";
  const [nextAtMount] = useState(next);
  const openedHere = next && !nextAtMount;
  return (
    <li
      aria-current={next ? "step" : undefined}
      className={cn(
        "relative",
        // The next step reads as the one to do by its band, its filled brand
        // number and its primary button, the way the rail marks the open
        // screen with a band alone. No rule down its leading edge: a bar down
        // one side of a rounded card reads as decoration, not as state.
        next && "bg-panel-2",
      )}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <StepMark index={index} done={done} next={next} />
        {/* The words and the button share a wrapping row. The words ask for
            16rem before the button may sit beside them, so on a phone the
            button drops under the sentence instead of squeezing a title like
            "Set the console domain and HTTPS" into a three-word column. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-3 gap-y-2.5">
          <div className="min-w-0 flex-1 basis-64">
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
            <p
              className={cn("mt-0.5 text-ui", done ? "text-tx-3" : "text-tx-2")}
            >
              {step.line}
            </p>
            <StepNote step={step} done={done} mode={mode} className="mt-2.5" />
          </div>
          {done || children || !step.href ? null : (
            <LinkButton
              href={step.href}
              size="sm"
              variant={variant}
              data-variant={variant}
              className="flex-none"
            >
              {step.action}
            </LinkButton>
          )}
        </div>
      </div>
      {/* A body that opens while the card is on screen (the poll found the
          step above it done) fades in where the row grew. One that was
          already open when the home was drawn is just there: the home is
          visited many times a day. */}
      {children ? (
        <div className={cn("px-4 pb-4 sm:pl-13", openedHere && "animate-fade")}>
          {children}
        </div>
      ) : null}
    </li>
  );
}
