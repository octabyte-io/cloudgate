/**
 * The read-only link to a Stripe customer in Stripe's own dashboard, for the
 * Operator's detail page (ADR-0100). A test-mode key's customers live under
 * the dashboard's `/test/` path, a live key's at its root; a secret key and a
 * restricted key say which by their prefix. Null with no customer (an
 * Enterprise or Attached Organization) or no key.
 */
export function stripeCustomerUrlOf(
  secretKey: string | undefined,
  customerId: string | null,
): string | null {
  if (!customerId || !secretKey) return null;
  const test = /^(sk|rk)_test_/.test(secretKey);
  return `https://dashboard.stripe.com/${test ? 'test/' : ''}customers/${encodeURIComponent(customerId)}`;
}
