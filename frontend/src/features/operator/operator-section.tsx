"use client";

import { notFound } from "next/navigation";
import { useState } from "react";

import { Card } from "@/components/console/card";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import { useArrival } from "@/components/console/use-arrival";
import { cn } from "@/lib/utils";

import { SectionFailed, SectionPending } from "../settings/section-states";
import { AbuseReportsCard, ForwardAbuseReportModal } from "./abuse-reports";
import { BoughtServersSection } from "./bought-servers-section";
import { EnterpriseModal } from "./enterprise-modal";
import { OrganizationList, type Acting } from "./organization-list";
import { OrphanMachinesSection } from "./orphan-machines-section";
import {
  LiftSuspensionModal,
  SuspendOrganizationModal,
} from "./suspension-modals";
import { useIsOperator, useOperatorOrganizations } from "./use-operator";

/**
 * The Operator page (ADR-0050): every Organization on the Hosted
 * instance, with its account facts — name, created, owner, members, Plan,
 * a plain State and whether its free trial is used, Servers and Cloud
 * Environments used against its counts, and Enterprise. The list stays flat
 * (ADR-0059): an Attached Organization is a row of its own, "Paid by" its
 * Paying Organization, and nothing here attaches, detaches or re-points one. Nothing from inside a Project, because the API sends nothing
 * from there. Each row can be suspended with a reason, or lifted,
 * and switched to Enterprise with its counts, or back.
 *
 * **There is no such page for anybody else.** Self-hosted, or for a person
 * who is not an Operator, it is the console's not-found screen, the same as
 * an address that names nothing: the settings list does not offer it either.
 *
 * Under the Organizations, the **Bought Servers** section (#1399): the Server
 * markup and margin floor, and every Bought Server with its real margin.
 *
 * Each row can also be sent an abuse report (#1401), and the open ones
 * are listed with their deadlines between the two.
 */
export function OperatorSection() {
  const { operator, pending } = useIsOperator();
  const organizations = useOperatorOrganizations(operator);
  const [acting, setActing] = useState<Acting | null>(null);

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
      <OrganizationsCard
        organizations={organizations.data}
        acting={acting}
        setActing={setActing}
      />
      <AbuseReportsCard />
      <BoughtServersSection />
      <OrphanMachinesSection />
    </div>
  );
}

function OrganizationsCard({
  organizations,
  acting,
  setActing,
}: {
  organizations: OperatorOrganization[];
  acting: Acting | null;
  setActing: (acting: Acting | null) => void;
}) {
  return (
    <Card>
      <Card.Header
        title="Organizations"
        sub="Account facts only. Supporting a customer inside their Projects means being invited as a member."
        headingLevel={2}
      />
      <Card.Body flush>
        <OrganizationList organizations={organizations} act={setActing} />
      </Card.Body>
      {acting?.kind === "suspend" ? (
        <SuspendOrganizationModal
          organization={acting.organization}
          open
          onOpenChange={(open) => !open && setActing(null)}
        />
      ) : null}
      {acting?.kind === "enterprise" ? (
        <EnterpriseModal
          organization={acting.organization}
          open
          onOpenChange={(open) => !open && setActing(null)}
        />
      ) : null}
      {acting?.kind === "abuse" ? (
        <ForwardAbuseReportModal
          organization={acting.organization}
          open
          onOpenChange={(open) => !open && setActing(null)}
        />
      ) : null}
      {acting?.kind === "lift" ? (
        <LiftSuspensionModal
          organization={acting.organization}
          open
          onOpenChange={(open) => !open && setActing(null)}
        />
      ) : null}
    </Card>
  );
}
