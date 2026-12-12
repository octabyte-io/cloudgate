import { QueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/api/keys";
import type {
  InfrastructureHealth,
  InstanceAbout,
  RuntimeInfo,
  WebServerSettings,
} from "@/lib/api/endpoints/settings";
import type { TraefikConsoleStatus } from "@/lib/api/endpoints/traefik";

/** What one healthy self-hosted install reads back, so every card draws. */
export const ROW = {
  id: "ws_1",
  serverIp: "203.0.113.24",
  certificateType: "letsencrypt",
  https: true,
  host: "console.acme.dev",
  letsEncryptEmail: "ops@acme.dev",
  enableDockerCleanup: true,
  logCleanupCron: "0 0 * * *",
  buildsConcurrency: 2,
  cloudRunsConcurrency: 1,
  cloudRunTimeLimitMinutes: 60,
  requestedPreviewMaxTtlMinutes: 1440,
  enforceSSO: false,
  metricsConfig: {},
} as unknown as WebServerSettings;

const OBSERVED = new Date("2026-12-12T03:58:00Z").toISOString();

function probe<T>(declared: T | null, observed: T | null, scope: "host" | "process" = "host") {
  return { declared, observed, scope, drift: false };
}

const RUNTIME = {
  serverId: null,
  observedAt: OBSERVED,
  cloudgate: {
    scope: "process",
    version: "1.4.0",
    releaseTag: "v1.4.0",
    node: "22.23.5",
    uptimeSeconds: 412_000,
  },
  postgres: probe(null, "16.4", "process"),
  traefik: probe("3.3.4", "3.3.4"),
  docker: probe("28.0.1", "28.0.1"),
  swarm: probe(null, "active"),
  operatingSystem: probe(null, "Ubuntu 24.04.1 LTS"),
  kernel: probe(null, "6.8.0"),
  mongoRefusesKernel: false,
  uptimeSeconds: probe(null, 1_904_000),
  cloudgateNetwork: probe(true, true),
  directory: {
    path: "/etc/cloudgate",
    freeBytes: 61_000_000_000,
    totalBytes: 160_000_000_000,
  },
} as unknown as RuntimeInfo;

const HEALTH: InfrastructureHealth = {
  postgres: { status: "healthy" },
  traefik: { status: "healthy" },
};

const ABOUT: InstanceAbout = {
  product: "cloudgate",
  version: "1.4.0",
  apiUrl: null,
  consoleOrigin: "https://console.acme.dev",
  mode: "self-hosted",
};

const ROUTER: TraefikConsoleStatus = {
  state: "checked",
  checkedAt: OBSERVED,
  rejections: [],
};

/**
 * A client that never asks the network: every key the Instance cards read is
 * seeded and `staleTime: Infinity`, so the real screen renders with no backend
 * and nothing refetches.
 */
export function seededClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false },
    },
  });
  client.setQueryData(keys.webServerSettings(), ROW);
  client.setQueryData(keys.instanceRuntimeInfo(null), RUNTIME);
  client.setQueryData(keys.instanceHealth(), HEALTH);
  client.setQueryData(keys.instanceAbout(), ABOUT);
  client.setQueryData(keys.instanceVersion(), "1.4.0");
  client.setQueryData(keys.instanceReleaseTag(), "v1.4.0");
  client.setQueryData(keys.instanceIp(), "203.0.113.24");
  client.setQueryData(keys.consoleRouterStatus(), ROUTER);
  return client;
}
