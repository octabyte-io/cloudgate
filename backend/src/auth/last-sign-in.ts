import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import type { DrizzleDB } from '../db/drizzle.module';
import * as schema from '../db/schema';

/**
 * A person's **Last sign-in** (ADR-0100): the start of the newest session
 * that a completed sign-in gave them.
 *
 * better-auth mints a session for more than a sign-in, so "a session was
 * created" is not the fact on its own. This file says which ones count.
 */

/**
 * Endpoints that hand a person who is already signed in a fresh session in
 * place of the one they used: a password change that signs out every other
 * session, and turning 2FA on or off. None of them is a sign-in.
 */
const REISSUING_PATHS = new Set([
  '/change-password',
  '/two-factor/enable',
  '/two-factor/disable',
]);

/**
 * The password step of a sign-in. For a person with 2FA on, the two-factor
 * plugin's after-hook decides once the handler has finished: it deletes the
 * session again and answers with the challenge, unless the request carries a
 * trusted-device cookie, in which case the session stands.
 */
const PASSWORD_STEP_PATHS = new Set([
  '/sign-in/email',
  '/sign-in/username',
  '/sign-in/phone-number',
]);

/** The parts of better-auth's endpoint context the decision reads. */
export type SessionCreateContext =
  | {
      path?: string;
      context?: { session?: { user?: { id?: string } } | null };
    }
  | null
  | undefined;

/** Writes `startedAt` as the person's Last sign-in. */
export async function recordLastSignIn(
  db: DrizzleDB,
  userId: string,
  startedAt: Date,
): Promise<void> {
  await db
    .update(schema.user)
    .set({ lastSignInAt: startedAt })
    .where(eq(schema.user.id, userId));
}

/**
 * Whether the session just created, in the session-create database hook,
 * is a completed sign-in that the hook records itself.
 *
 * Not when the endpoint reissues a session (a password change, 2FA on or
 * off), nor when the request was already signed in as the same person (the
 * TOTP or OTP verification that finishes setting 2FA up, which reissues the
 * session it came with). A completed second factor arrives with only the
 * challenge cookie and no session, so it counts.
 *
 * Not here either for the password step of someone with 2FA on: whether it
 * is a sign-in is only known after the two-factor plugin's after-hook, so
 * {@link lastSignInAfterTwoFactor} records that one.
 */
export async function recordsLastSignInOnCreate(
  db: DrizzleDB,
  context: SessionCreateContext,
  userId: string,
): Promise<boolean> {
  const path = context?.path ?? '';
  if (REISSUING_PATHS.has(path)) return false;
  if (context?.context?.session?.user?.id === userId) return false;
  if (PASSWORD_STEP_PATHS.has(path)) {
    const [row] = await db
      .select({ twoFactorEnabled: schema.user.twoFactorEnabled })
      .from(schema.user)
      .where(eq(schema.user.id, userId));
    if (row?.twoFactorEnabled) return false;
  }
  return true;
}

/**
 * Records the password step of a person with 2FA on when it ended in a
 * session, which is a sign-in from a trusted device. Listed after
 * `twoFactor()` so its after-hook runs once the two-factor plugin's has
 * deleted a pending session and cleared `newSession`; plugin after-hooks run
 * in the order the plugins are listed.
 */
export function lastSignInAfterTwoFactor(db: DrizzleDB): BetterAuthPlugin {
  return {
    id: 'last-sign-in-after-two-factor',
    hooks: {
      after: [
        {
          matcher: (context) => PASSWORD_STEP_PATHS.has(context.path ?? ''),
          handler: createAuthMiddleware(async (ctx) => {
            const created = ctx.context.newSession;
            if (!created?.user.twoFactorEnabled) return;
            await recordLastSignIn(
              db,
              created.user.id,
              created.session.createdAt,
            );
          }),
        },
      ],
    },
  };
}
