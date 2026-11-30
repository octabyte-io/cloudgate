import { centsUsd } from "@/lib/buy/buy-charges";
import { wholeUsd } from "@/lib/buy/buy-model";

/**
 * US cents a month: `$5/month`. The backend tidies a Bought Server's prices
 * to whole dollars, so that is the usual shape; a price with cents in it is
 * written out to the cent (`$6.80/month`), never as `$6.8/month`.
 */
export function perMonth(cents: number): string {
  const amount = cents % 100 === 0 ? wholeUsd(cents / 100) : centsUsd(cents);
  return `${amount}/month`;
}
