# The Operator page shows each Organization's people and their last sign-in on a detail page of its own

Status: accepted. Spec #249. Amends [ADR-0050](0050-the-operator-acts-on-an-organization-only-through-the-hosted-only-operator-page.md) (the list of account facts an Operator reads, and where the writes sit). Everything else in it stands: account facts only, nothing inside a Project, no impersonation, every write in the target Organization's audit log.

ADR-0050 listed the facts the Operator page shows: name, creation date, owner email, member count, Plan, State, Trial used, counts and Enterprise. Telling an active customer from an abandoned sign-up or a dormant one needs more than that, and one crowded row per Organization cannot hold it. We considered keeping the page owner-only, but an owner who never signs in while two admins deploy daily would make an active Organization look dead.

## Decision

- **Each Organization gets a detail page** under the Operator page. The list stays the place to find one and becomes read-and-click; Suspend, Lift, Enterprise and Forward abuse report move to the detail page.
- **People are account facts.** The detail page lists every person member (never an Agent) with name, email, role, whether the email is verified, whether 2FA is on, and their last sign-in. The list row shows the owner's.
- **Last sign-in, not last seen.** Each person carries the time their newest session started, written when a session is created, so it costs ordinary requests nothing. An Organization's last sign-in is the newest of its people's. Sessions are deleted on sign-out and expiry, so they are not history; a person who has not signed in since this shipped reads "Not recorded yet". "Last seen" on every request was rejected: more accurate, but a write on the request path.
- **More account facts on the detail page:** the owner's sign-in method (password or SSO) and join date; trial start and end, first-paid date, add-ons, the deletion date of a lapsed Organization and a read-only link to its Stripe customer; the number of its Cloud accounts and of its Projects (counts only, never names or contents) and its Bought Servers; who pays for it or whom it pays for; and every Operator write on it, read from its own audit log.

Still never shown: anything inside a Project (names, Services, env values, logs), a Server's address, or a person's IP address or browser. Viewing is still not recorded.

## Amendment (2026-12-13): what the build of spec #249 does differently

Three points above were overtaken by [spec #249](https://github.com/octabyte-io/cloudgate/issues/249), and the build follows the spec:

- **The list row shows the Organization's Last sign-in, not the owner's.** It is the newest of its person members', as the spec's "Last sign-in" decision says, and it is what the list sorts by. An owner's own sign-in is on the detail page's People card. This is the reason given in the Context above, applied to the list too: an owner who never signs in must not make an active Organization look dormant.
- **The list response carries every person member's name and email**, never an Agent's, so the list's search finds an Organization by any person in it (spec #249, "List API"). The list does not display them; they are the account facts the detail page already shows, sent one page earlier.
- **Only a completed sign-in moves Last sign-in, and one case is written outside the session-create hook.** better-auth also creates sessions that are not sign-ins: the password step of someone with 2FA on (the two-factor plugin deletes that session and answers with the challenge), a password change that signs out every other session, turning 2FA on or off, and the TOTP or OTP check that finishes turning it on. The session-create database hook skips these by endpoint path, and by the request already being signed in as the same person. Whether the password step of someone with 2FA on is a sign-in is known only after the two-factor plugin's after-hook, which keeps the session for a trusted device; a small plugin listed after `twoFactor()` records that case (`backend/src/auth/last-sign-in.ts`). Every other sign-in (password, SSO, the confirmation link, a completed second factor) is still written in the hook.
