import { CodeWell } from "@/components/console/code-well";
import { CopyButton } from "@/components/console/copy-button";
import { SameMachineNote } from "@/components/console/same-machine";
import type { InstanceMode } from "@/lib/api/endpoints/settings";
import { cn } from "@/lib/utils";

import type { Step } from "./steps";

/**
 * What a Self-hosted step shows under its row whether or not it is next
 * (#211): the Same-machine warning beside the Server step, which the platform
 * host has done from the first sign-in, and the mail settings while this
 * Instance cannot send email. The Hosted instance shows neither.
 */
export function StepNote({
  step,
  done,
  mode,
  className,
}: {
  step: Step;
  done: boolean;
  mode: InstanceMode;
  className?: string;
}) {
  if (mode !== "self-hosted") return null;
  if (step.id === "server") {
    return (
      <SameMachineNote subject="the Services on it" className={className} />
    );
  }
  if (step.id === "email" && !done)
    return <MailSettings className={className} />;
  return null;
}

/**
 * The install configuration that turns email on, as `docs/deploy.md` names
 * it. Setting up email stays install configuration (spec #205, out of
 * scope), so the console names the settings and never reads them: the
 * backend answers only whether `MAIL_PROVIDER` is set.
 */
const MAIL_SETTINGS = `MAIL_PROVIDER=smtp                  # or resend, with RESEND_API_KEY=… instead of the SMTP_* keys
MAIL_FROM_ADDRESS=cloudgate@example.com
SMTP_SERVER=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=…
SMTP_PASSWORD=…`;

function MailSettings({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-ui text-tx-2">
          Add these to{" "}
          <code className="font-mono">/etc/default/cloudgate-backend</code>,
          then run{" "}
          <code className="font-mono">systemctl restart cloudgate-backend</code>
          .
        </p>
        <CopyButton value={MAIL_SETTINGS} label="mail settings" />
      </div>
      <CodeWell content={MAIL_SETTINGS} label="Mail settings for the install" />
    </div>
  );
}
