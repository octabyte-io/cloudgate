"use client";

import { useState } from "react";

import { useWebServerSettings } from "@/lib/api/use-web-server-settings";
import { useArrival } from "@/components/console/use-arrival";
import { SectionTabs } from "@/components/console/section-tabs";
import { INSTANCE_TABS } from "@/lib/settings/tabs";

import { SectionFailed, SectionPending } from "../section-states";
import { CloudRunLimitsCard } from "./cloud-run-limits-card";
import { ConcurrentBuildsCard } from "./concurrent-builds-card";
import { AssignDomainCard } from "./console-domain-card";
import { ConsoleRouterCard } from "./console-router-card";
import { RequestedPreviewMaxTtlCard } from "./requested-preview-max-ttl-card";
import { GpuCard } from "./gpu-card";
import { InstanceDangerZone } from "./instance-danger-zone";
import { PublicAddressCard } from "./public-address-card";
import { HealthCard } from "./instance-health-card";
import { IdentityCard } from "./instance-identity-card";
import { RuntimeCard } from "./instance-runtime-card";

/**
 * This deployment of Cloudgate: what it is, where it is reached, whether its
 * dependencies are up, and the two controls that restart it.
 *
 * Eleven cards, so they sit under five tabs (`SectionTabs`); each tab's id is
 * in `lib/settings/tabs.ts`, which is what links into this screen name.
 *
 * Every card is a sibling file, named for the card it draws. The public
 * address was the last inline one, until it learned to refuse an address this
 * server does not know as its own. Concurrent builds joined them when it grew a licence notice: it is one
 * field, but which sentence it shows depends on a second read.
 */
export function InstanceSection() {
  const settings = useWebServerSettings();
  /**
   * Whether anybody has asked GitHub for the latest Cloudgate version yet.
   *
   * It lives here rather than in either card because **both** need it and they
   * need it for opposite reasons: the identity card uses it to decide whether to
   * say "not checked yet", and the danger zone uses it to decide whether
   * "Update and restart" would do anything at all. The query itself is shared —
   * same key, so the second reader is a cache hit — but "has this been asked
   * for" is a fact about the session and not about the answer.
   */
  const [checkedUpdates, setCheckedUpdates] = useState(false);

  const arrival = useArrival(settings.isPending);
  if (settings.isPending) return <SectionPending title="This instance" rows={4} />;
  if (settings.error || !settings.data) {
    return (
      <SectionFailed title="This instance" error={settings.error}>
        Everything on this screen hangs off the one settings row, so nothing else
        here can be shown until that read works.
      </SectionFailed>
    );
  }

  const row = settings.data;

  return (
    <div className={arrival}>
      <SectionTabs
        label="Instance settings"
        tabs={[
          {
            id: INSTANCE_TABS.overview,
            label: "Overview",
            icon: "info",
            lede: "Which Cloudgate this is, what its host runs, and whether its dependencies are up.",
            content: (
              <>
                <IdentityCard
                  checked={checkedUpdates}
                  onCheck={() => setCheckedUpdates(true)}
                />
                {/*
                  Directly under the identity card, because the two are the
                  declared and the observed halves of one question and the
                  identity card is the half that cannot answer it:
                  `/settings/version` re-serves a constant this process was
                  compiled with. On an instance with no `Server` rows this is
                  the only screen in the console showing a reading off a real
                  machine — every other one lives under a `[serverId]` route.
                */}
                <RuntimeCard />
                <HealthCard />
              </>
            ),
          },
          {
            id: INSTANCE_TABS.address,
            label: "Address and domain",
            icon: "globe",
            lede: "Where this console is reached, and what Traefik made of it.",
            content: (
              <>
                <PublicAddressCard value={row.serverIp} />
                <AssignDomainCard
                  host={row.host}
                  https={row.https}
                  certificateType={row.certificateType}
                  letsEncryptEmail={row.letsEncryptEmail}
                />
                {/* Directly under the form that writes `dynamic/cloudgate.yml`,
                    because what Traefik made of that file is the answer to the
                    question the form raises — the card itself explains why the
                    report can live inside the console it is about. */}
                <ConsoleRouterCard />
              </>
            ),
          },
          {
            id: INSTANCE_TABS.builds,
            label: "Builds and previews",
            icon: "layers",
            lede: "How much work this instance takes on at once, and for how long.",
            content: (
              <>
                <ConcurrentBuildsCard value={row.buildsConcurrency} />
                <CloudRunLimitsCard
                  concurrency={row.cloudRunsConcurrency}
                  timeLimitMinutes={row.cloudRunTimeLimitMinutes}
                />
                <RequestedPreviewMaxTtlCard
                  value={row.requestedPreviewMaxTtlMinutes}
                />
              </>
            ),
          },
          {
            id: INSTANCE_TABS.gpu,
            label: "GPU",
            icon: "cpu",
            lede: "Whether the platform host can hand its cards to Applications.",
            content: <GpuCard />,
          },
          {
            id: INSTANCE_TABS.danger,
            label: "Danger zone",
            icon: "alert",
            lede: "Updating, restarting, and emptying the build queue.",
            content: <InstanceDangerZone checked={checkedUpdates} />,
          },
        ]}
      />
    </div>
  );
}
