/**
 * The shape of a **generated host**: what `DomainsService` makes for a
 * Service, `<appName>-<six hex digits>[-<address, dashed>].sslip.io`, the
 * appName cut to 40 characters. Every other host, a `*.sslip.io` one typed
 * in included (#1411), is not one.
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

/**
 * Whether `host` has a generated host's shape, `<name>-<six hex
 * digits>[-<address, dashed>].sslip.io`, whatever name it was made from: a
 * Service's appName ({@link isGeneratedHost}), or a Template's id and its
 * compose service, which a Template setup names its hosts after
 * (`generatedHostName`). For a question about every Service at once, where
 * which name made a host is not known (the Getting started domain step). A
 * host typed in to that same shape cannot be told from one.
 */
export function hasGeneratedHostShape(host: string): boolean {
  return /^[^.]+-[0-9a-f]{6}(-[0-9a-f-]+)?\.sslip\.io$/i.test(host);
}
