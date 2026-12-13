"use client";

import { notFound } from "next/navigation";

import { Card } from "@/components/console/card";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import { useArrival } from "@/components/console/use-arrival";
import { cn } from "@/lib/utils";

import { SectionFailed, SectionPending } from "../settings/section-states";
import { AbuseReportsCard } from "./abuse-reports";
import { BoughtServersSection } from "./bought-servers-section";
import { OrganizationList } from "./organization-list";
import { OrphanMachinesSection } from "./orphan-machines-section";
import { useIsOperator, useOperatorOrganizations } from "./use-operator";

/**
 * The Operator page (ADR-0050): every Organization on the Hosted
 * instance, with its account facts — name, created, owner, members, Plan,
 * a plain State and whether its free trial is used, Servers and Cloud
 * Environments used against its counts, and Enterprise. The list stays flat
 * (ADR-0059): an Attached Organization is a row of its own, "Paid by" its
 * Paying Organization, and nothing here attaches, detaches or re-points one. Nothing from inside a Project, because the API sends nothing
 * from there. Each name opens the Organization's detail page
 * (`OrganizationDetail`), where it can be suspended with a reason, or lifted,
 * switched to Enterprise with its counts, or back, and sent an abuse report.
 *
 * **There is no such page for anybody else.** Self-hosted, or for a person
 * who is not an Operator, it is the console's not-found screen, the same as
 * an address that names nothing: the settings list does not offer it either.
 *
 * Under the Organizations, the **Bought Servers** section (#1399): the Server
 * markup and margin floor, and every Bought Server with its real margin.
 *
 * The open abuse reports (#1401) are listed with their deadlines between the
 * two.
 */
export function OperatorSection() {
  const { operator, pending } = useIsOperator();
  const organizations = useOperatorOrganizations(operator);

  const arrival = useArrival(pending || organizations.isPending);
  if (pending) return <SectionPending title="Organizations" rows={4} />;
  if (!operator) notFound();

  if (organizations.isPending) {
    return <SectionPending title="Organizations" rows={4} />;
  }
  if (organizations.error) {
    return (
      <SectionFailed
        title="Organizations"
        error={organizations.error}
        onRetry={() => void organizations.refetch()}
      />
    );
  }

  return (
    <div className={cn("grid gap-5.5", arrival)}>
      <OrganizationsCard organizations={organizations.data} />
      <AbuseReportsCard />
      <BoughtServersSection />
      <OrphanMachinesSection />
    </div>
  );
}

function OrganizationsCard({
  organizations,
}: {
  organizations: OperatorOrganization[];
}) {
  return (
    <Card>
      <Card.Header
        title="Organizations"
        sub="Account facts only. Supporting a customer inside their Projects means being invited as a member."
        headingLevel={2}
      />
      <Card.Body flush>
        <OrganizationList organizations={organizations} />
      </Card.Body>
    </Card>
  );
}
