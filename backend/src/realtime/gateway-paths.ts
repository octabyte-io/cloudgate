/**
 * The six WebSocket gateways' paths, one per `@WebSocketGateway` under
 * `realtime/gateways/`.
 *
 * Listed here for the readers that cannot import a decorator: Traefik's
 * routing, through `REALTIME_RULE` (`traefik/config/hosted.ts`), which the
 * Hosted instance's `dynamic/hosted.yml` and a saved console domain's
 * `dynamic/cloudgate.yml` (`traefik/config/web-server.ts`) both build their
 * socket routers from: exactly these paths to the API, everything else to the
 * console. A seventh gateway missing from this list would be routed to the
 * console and never connect, so `backend/test/traefik/hosted.spec.ts` holds
 * the list to the decorators.
 */
export const REALTIME_GATEWAY_PATHS = [
  '/listen-deployment',
  '/listen-server-setup',
  '/listen-docker-stats-monitoring',
  '/docker-container-logs',
  '/docker-container-terminal',
  '/terminal',
] as const;
