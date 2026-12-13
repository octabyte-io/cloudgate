import { stripeCustomerUrlOf } from '../../src/operator/stripe-dashboard';

describe('stripeCustomerUrlOf', () => {
  it("links a test key's customer under the dashboard's test-mode path", () => {
    expect(stripeCustomerUrlOf('sk_test_51Abc', 'cus_R2x8LmQ4')).toBe(
      'https://dashboard.stripe.com/test/customers/cus_R2x8LmQ4',
    );
    expect(stripeCustomerUrlOf('rk_test_51Abc', 'cus_R2x8LmQ4')).toBe(
      'https://dashboard.stripe.com/test/customers/cus_R2x8LmQ4',
    );
  });

  it("links a live key's customer at the dashboard's root", () => {
    expect(stripeCustomerUrlOf('sk_live_51Abc', 'cus_R2x8LmQ4')).toBe(
      'https://dashboard.stripe.com/customers/cus_R2x8LmQ4',
    );
    expect(stripeCustomerUrlOf('rk_live_51Abc', 'cus_R2x8LmQ4')).toBe(
      'https://dashboard.stripe.com/customers/cus_R2x8LmQ4',
    );
  });

  it('gives no link without a Stripe customer', () => {
    expect(stripeCustomerUrlOf('sk_live_51Abc', null)).toBeNull();
    expect(stripeCustomerUrlOf(undefined, 'cus_R2x8LmQ4')).toBeNull();
  });
});
