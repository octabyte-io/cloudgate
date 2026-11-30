/**
 * The shape of a **generated host**: what `DomainsService` makes for a
 * Service, `<appName>-<six hex digits>[-<address, dashed>].sslip.io`, the
 * appName cut to 40 characters. Every other host, a `*.sslip.io` one the user
 * typed included (#1411), is not one.
 *
 * `address` is the dashed address the host must carry: `''` for none, a
 * string for exactly that one, and absent for any address at all, which is
 * the question "is this a generated host?" asks when nothing says which
 * Server it was generated on (the Getting started domain step).
 */
export function isGeneratedHost(
  host: string,
  appName: string,
  address?: string,
): boolean {
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tail =
    address === undefined
      ? '(-[0-9a-f-]+)?'
      : address === ''
        ? ''
        : `-${escape(address)}`;
  return new RegExp(
    `^${escape(appName.substring(0, 40))}-[0-9a-f]{6}${tail}\\.sslip\\.io$`,
    'i',
  ).test(host);
}
