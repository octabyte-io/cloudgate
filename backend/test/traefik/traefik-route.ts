import type { FileConfig } from '../../src/traefik/config/file-types';

/**
 * Where Traefik sends a request: the matching routers on the entry point, the
 * longest rule first (Traefik's default priority), to its service's server.
 * The rules here use only Host, Path, PathPrefix, `&&`, `||` and parentheses.
 *
 * Shared by the two files that put the six gateway paths on a hostname —
 * `hosted.spec.ts` for `dynamic/hosted.yml` and `web-server.spec.ts` for
 * `dynamic/cloudgate.yml` — so both are asked the same question the same way.
 */
export function upstream(
  config: FileConfig,
  entryPoint: 'web' | 'websecure',
  host: string,
  pathname: string,
): { url: string; router: string } | null {
  const routers = Object.entries(config.http?.routers ?? {})
    .filter(([, router]) => router.entryPoints?.includes(entryPoint))
    .sort(([, a], [, b]) => b.rule.length - a.rule.length);
  for (const [name, router] of routers) {
    const expression = router.rule
      .replace(/Host\(`([^`]*)`\)/g, (_, h: string) => String(h === host))
      .replace(/PathPrefix\(`([^`]*)`\)/g, (_, p: string) =>
        String(pathname.startsWith(p)),
      )
      .replace(/Path\(`([^`]*)`\)/g, (_, p: string) => String(pathname === p));
    if (evaluate(expression)) {
      const service = config.http?.services?.[router.service];
      return { url: service!.loadBalancer!.servers[0].url, router: name };
    }
  }
  return null;
}

/** A rule reduced to `true`/`false`, `&&`, `||` and parentheses, evaluated. */
function evaluate(expression: string): boolean {
  let e = expression.replace(/\s+/g, '');
  if (!/^[truefals&|()]+$/.test(e)) throw new Error(`cannot read ${e}`);
  for (;;) {
    const next = e
      .replace(/\((true|false)\)/g, '$1')
      .replace(/(true|false)&&(true|false)/g, (_, a: string, b: string) =>
        String(a === 'true' && b === 'true'),
      )
      .replace(
        /(?<!&&)(true|false)\|\|(true|false)(?!&&)/g,
        (_, a: string, b: string) => String(a === 'true' || b === 'true'),
      );
    if (next === e) break;
    e = next;
  }
  if (e !== 'true' && e !== 'false') throw new Error(`cannot reduce ${e}`);
  return e === 'true';
}
