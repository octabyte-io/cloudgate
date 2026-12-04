"use client";

import { AuthLink } from "@/app/(auth)/_components/auth-link";
import { AuthPanel } from "@/app/(auth)/_components/auth-panel";
import { PasswordInput } from "@/components/console/password-input";
import { SubmitButton } from "@/components/console/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * The three doors as they look, without the forms behind them: the same
 * `AuthPanel`, inputs and button the real screens use, so a backdrop is judged
 * against the real weight of the column. Nothing here submits.
 */
function Row({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export type Screen = "sign-in" | "sign-up" | "forgot";

export function Panel({ screen }: { screen: Screen }) {
  if (screen === "sign-up") {
    return (
      <AuthPanel
        title="Create your account"
        lede="Deploy and operate your applications, databases and servers."
        footer={
          <span>
            Have an account? <AuthLink href="#">Sign in</AuthLink>
          </span>
        }
      >
        <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
          <Row id="name" label="Name">
            <Input id="name" placeholder="e.g. Ada Lovelace" />
          </Row>
          <Row id="email" label="Email">
            <Input id="email" type="email" placeholder="you@example.com" />
          </Row>
          <Row id="org" label="Organization name">
            <Input id="org" placeholder="e.g. Acme" />
          </Row>
          <Row id="password" label="Password">
            <PasswordInput id="password" />
          </Row>
          <SubmitButton block>Create account</SubmitButton>
        </form>
      </AuthPanel>
    );
  }
  if (screen === "forgot") {
    return (
      <AuthPanel
        title="Reset your password"
        lede="We'll email you a link to choose a new one."
        footer={<AuthLink href="#">Back to sign in</AuthLink>}
      >
        <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
          <Row id="email" label="Email">
            <Input id="email" type="email" placeholder="you@example.com" />
          </Row>
          <SubmitButton block>Send reset link</SubmitButton>
        </form>
      </AuthPanel>
    );
  }
  return (
    <AuthPanel
      title="Sign in"
      lede="Deploy and operate your applications, databases and servers."
      footer={
        <span>
          No account yet? <AuthLink href="#">Create one</AuthLink>
        </span>
      }
    >
      <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
        <Row id="email" label="Email">
          <Input id="email" type="email" placeholder="you@example.com" />
        </Row>
        <div className="grid gap-1.5">
          <Row id="password" label="Password">
            <PasswordInput id="password" />
          </Row>
          <p className="text-meta">
            <AuthLink href="#">Forgot your password?</AuthLink>
          </p>
        </div>
        <SubmitButton block>Sign in</SubmitButton>
      </form>
    </AuthPanel>
  );
}
