import Link from "next/link";

import { Chip } from "@/components/console/chip";
import { Cols } from "@/components/console/cols";
import { PageHeader } from "@/components/console/page-header";
import { StatGrid, StatTile } from "@/components/console/stat-tile";

import { countOf, SignIn, StateValue } from "./bits";
import {
  Actions,
  BillingCard,
  HistoryCard,
  PeopleCard,
  SuspensionBanner,
  UsageCard,
} from "./detail-parts";
import { lastSignInOf, ownerOf, type ProtoOrganization } from "./fixtures";

function Crumb({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-block text-ui text-tx-2 hover:text-tx"
    >
      ← Organizations
    </Link>
  );
}

function Header({ org }: { org: ProtoOrganization }) {
  const owner = ownerOf(org);
  return (
    <PageHeader
      className="mb-0"
      title={org.name}
      icon="building"
      badges={
        <>
          <StateValue state={org.state} />
          {org.enterprise ? <Chip variant="brand">Enterprise</Chip> : null}
        </>
      }
      lede={`Owned by ${owner.name}, ${owner.email}.`}
      actions={<Actions org={org} />}
    />
  );
}

/**
 * Detail A: one column, read top to bottom. A row of figures first (is it
 * alive, how big), then People, then Billing and Usage side by side, then the
 * history. The writes sit in the header, where they are on every other page.
 */
export function DetailStacked({
  org,
  backHref,
  hrefOf,
}: {
  org: ProtoOrganization;
  backHref: string;
  hrefOf: (id: string) => string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Crumb href={backHref} />
        <Header org={org} />
      </div>
      <SuspensionBanner org={org} />
      <StatGrid>
        <StatTile
          label="Last sign-in"
          value={<SignIn iso={lastSignInOf(org)} />}
          detail="Any person in it"
        />
        <StatTile label="People" value={org.people.length} />
        <StatTile label="Servers" value={countOf(org, org.servers)} />
        <StatTile
          label="Cloud Environments"
          value={countOf(org, org.cloudEnvironments)}
        />
      </StatGrid>
      <PeopleCard org={org} />
      <div className="grid grid-cols-1 items-start gap-5 cols:grid-cols-2">
        <BillingCard org={org} hrefOf={hrefOf} />
        <UsageCard org={org} />
      </div>
      <HistoryCard org={org} />
    </div>
  );
}

/**
 * Detail B: main column and rail. The people and history (the long, growing
 * lists) in the main column; the short account facts in the rail, so Plan and
 * State stay beside whatever the Operator is reading.
 */
export function DetailRail({
  org,
  backHref,
  hrefOf,
}: {
  org: ProtoOrganization;
  backHref: string;
  hrefOf: (id: string) => string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Crumb href={backHref} />
        <Header org={org} />
      </div>
      <SuspensionBanner org={org} />
      <Cols
        asideLabel="Account facts"
        aside={
          <>
            <BillingCard org={org} hrefOf={hrefOf} />
            <UsageCard org={org} />
          </>
        }
      >
        <PeopleCard org={org} />
        <HistoryCard org={org} />
      </Cols>
    </div>
  );
}
