"use client";

import { createContext, useContext, useState } from "react";

import type { IconName } from "@/lib/design/icons";
import { CloudRunLimitsCard } from "@/features/settings/platform/cloud-run-limits-card";
import { ConcurrentBuildsCard } from "@/features/settings/platform/concurrent-builds-card";
import { AssignDomainCard } from "@/features/settings/platform/console-domain-card";
import { ConsoleRouterCard } from "@/features/settings/platform/console-router-card";
import { GpuCard } from "@/features/settings/platform/gpu-card";
import { InstanceDangerZone } from "@/features/settings/platform/instance-danger-zone";
import { HealthCard } from "@/features/settings/platform/instance-health-card";
import { IdentityCard } from "@/features/settings/platform/instance-identity-card";
import { RuntimeCard } from "@/features/settings/platform/instance-runtime-card";
import { PublicAddressCard } from "@/features/settings/platform/public-address-card";
import { RequestedPreviewMaxTtlCard } from "@/features/settings/platform/requested-preview-max-ttl-card";

import { ROW } from "./fixtures";

/** One card on the page: where it is anchored, what it is called, and what it says. */
export type ProtoCard = {
  id: string;
  title: string;
  /** Extra words a filter matches, beyond the title. */
  keywords: string;
  /** The current value in a few words, for a collapsed group's summary. */
  value?: string;
  render: () => React.ReactNode;
};

export type ProtoGroup = {
  id: string;
  label: string;
  icon: IconName;
  lede: string;
  cards: ProtoCard[];
};

/**
 * The identity card and the danger zone share "has anybody checked for
 * updates", which `InstanceSection` holds in state; here a context does it,
 * since a variant may draw the two in different panels.
 */
const Checked = createContext<[boolean, (next: boolean) => void]>([false, () => undefined]);

export function CheckedProvider({ children }: { children: React.ReactNode }) {
  const state = useState(false);
  return <Checked.Provider value={state}>{children}</Checked.Provider>;
}

function Identity() {
  const [checked, setChecked] = useContext(Checked);
  return <IdentityCard checked={checked} onCheck={() => setChecked(true)} />;
}

function Danger() {
  const [checked] = useContext(Checked);
  return <InstanceDangerZone checked={checked} />;
}

/**
 * Settings → Instance's eleven cards, in today's order, cut into five groups.
 * The cuts keep the pairs `instance-section.tsx` puts side by side on purpose:
 * the identity card over the runtime reading, the console domain over what
 * Traefik made of it.
 */
export const GROUPS: ProtoGroup[] = [
  {
    id: "overview",
    label: "Overview",
    icon: "info",
    lede: "Which Cloudgate this is, what its host runs, and whether its dependencies are up.",
    cards: [
      { id: "this-instance", title: "This instance", keywords: "version mode update release tag", value: "v1.4.0 · Self-hosted", render: () => <Identity /> },
      { id: "runtime", title: "What this host is running", keywords: "runtime docker traefik postgres kernel node uptime disk", value: "Docker 28.0.1 · Traefik 3.3.4", render: () => <RuntimeCard /> },
      { id: "health", title: "Health", keywords: "postgres traefik healthy status", value: "All healthy", render: () => <HealthCard /> },
    ],
  },
  {
    id: "network",
    label: "Address and domain",
    icon: "globe",
    lede: "Where this console is reached, and what Traefik made of it.",
    cards: [
      { id: "public-address", title: "Public address", keywords: "ip server address", value: ROW.serverIp ?? "Not set", render: () => <PublicAddressCard value={ROW.serverIp} /> },
      {
        id: "console-domain",
        title: "Console domain",
        keywords: "host https certificate lets encrypt letsencrypt email tls ssl",
        value: `${ROW.host} · HTTPS`,
        render: () => (
          <AssignDomainCard
            host={ROW.host}
            https={ROW.https}
            certificateType={ROW.certificateType}
            letsEncryptEmail={ROW.letsEncryptEmail}
          />
        ),
      },
      { id: "console-routing", title: "Console routing", keywords: "traefik router rejected served", value: "Served", render: () => <ConsoleRouterCard /> },
    ],
  },
  {
    id: "builds",
    label: "Builds and previews",
    icon: "layers",
    lede: "How much work this instance takes on at once, and for how long.",
    cards: [
      { id: "concurrent-builds", title: "Concurrent builds", keywords: "queue parallel builds deployment", value: `${ROW.buildsConcurrency} at once`, render: () => <ConcurrentBuildsCard value={ROW.buildsConcurrency} /> },
      {
        id: "cloud-runs",
        title: "Cloud runs",
        keywords: "cloud run concurrency time limit minutes",
        value: `${ROW.cloudRunsConcurrency} at once · ${ROW.cloudRunTimeLimitMinutes} min`,
        render: () => (
          <CloudRunLimitsCard
            concurrency={ROW.cloudRunsConcurrency}
            timeLimitMinutes={ROW.cloudRunTimeLimitMinutes}
          />
        ),
      },
      { id: "preview-lifetime", title: "Requested preview lifetime", keywords: "preview ttl lifetime minutes", value: "24 hours", render: () => <RequestedPreviewMaxTtlCard value={ROW.requestedPreviewMaxTtlMinutes} /> },
    ],
  },
  {
    id: "gpu",
    label: "GPU",
    icon: "cpu",
    lede: "Whether the platform host can hand its cards to Applications.",
    cards: [{ id: "gpu-support", title: "GPU support", keywords: "gpu nvidia cuda card driver", value: "Not checked", render: () => <GpuCard /> }],
  },
  {
    id: "danger",
    label: "Danger zone",
    icon: "alert",
    lede: "Updating, restarting, and dropping the build queue.",
    cards: [{ id: "danger-zone", title: "Update or restart", keywords: "danger update restart upgrade queue empty", value: "Update · Restart · Empty the queue", render: () => <Danger /> }],
  },
];
