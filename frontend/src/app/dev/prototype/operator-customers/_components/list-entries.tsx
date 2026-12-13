import Link from "next/link";

import { Card } from "@/components/console/card";
import { Chip } from "@/components/console/chip";
import { RowTime } from "@/components/console/rows/cells";

import { countOf, planLabel, SignIn, StateValue, VerifiedMark } from "./bits";
import { useListFilter } from "./list-filter";
import { lastSignInOf, ORGANIZATIONS, ownerOf } from "./fixtures";

/**
 * Variant B: today's entry list, kept and calmed. Each Organization is one
 * link-row: name and owner on the left, its standing and last sign-in on the
 * right, a short facts line under it. The buttons are gone to the detail page.
 */
export function ListEntries({ hrefOf }: { hrefOf: (id: string) => string }) {
  const { shown, bar } = useListFilter(ORGANIZATIONS);
  return (
    <Card>
      <Card.Header
        title="Organizations"
        sub="Account facts only. Open one for its people, billing and history."
        headingLevel={2}
      />
      <Card.Body flush>
        {bar}
        <ul
          aria-label="Organizations on this instance"
          className="divide-y divide-line"
        >
          {shown.map((org) => {
            const owner = ownerOf(org);
            return (
              <li key={org.id}>
                <Link
                  href={hrefOf(org.id)}
                  className="group flex flex-wrap items-center gap-x-6 gap-y-2.5 px-4 py-3.5 transition-colors duration-100 hover:bg-panel-2 focus-visible:bg-panel-2 focus-visible:outline-none"
                >
                  <div className="min-w-0 grow basis-60">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-semibold text-tx group-hover:text-brand-tx">
                        {org.name}
                      </span>
                      {org.enterprise ? (
                        <Chip variant="brand">Enterprise</Chip>
                      ) : null}
                      {org.paidBy ? (
                        <Chip>Paid by {org.paidBy.name}</Chip>
                      ) : null}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-ui text-tx-2">
                      <span className="truncate">{owner.email}</span>
                      {!owner.verified ? <VerifiedMark person={owner} /> : null}
                    </p>
                    <p className="mt-1 text-meta text-tx-3 num">
                      {planLabel(org)} · {org.people.length}{" "}
                      {org.people.length === 1 ? "person" : "people"} ·{" "}
                      {countOf(org, org.servers)} Servers · Created{" "}
                      <RowTime iso={org.createdAt} />
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <StateValue state={org.state} />
                    <span className="text-meta text-tx-3">
                      Last sign-in <SignIn iso={lastSignInOf(org)} />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card.Body>
    </Card>
  );
}
