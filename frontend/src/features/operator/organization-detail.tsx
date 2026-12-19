"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { useState } from "react";

import { Chip } from "@/components/console/chip";
import { Cols } from "@/components/console/cols";
import { LinkButton } from "@/components/console/link-button";
import { Outcome } from "@/components/console/outcome";
import { Page } from "@/components/console/page";
import { PageHeader } from "@/components/console/page-header";
import { useArrival } from "@/components/console/use-arrival";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/api-error";
import type { OperatorOrganizationDetail } from "@/lib/api/endpoints/operator";
import { Icon } from "@/lib/design/icons";
import { personName } from "@/lib/format/person";
import { cn } from "@/lib/utils";

import { SectionFailed, SectionPending } from "../settings/section-states";
import { ForwardAbuseReportModal } from "./abuse-reports";
import { EnterpriseModal } from "./enterprise-modal";
import {
  BillingCard,
  SuspensionNote,
  UsageCard,
} from "./organization-detail-cards";
import { StateValue } from "./organization-facts";
import { HistoryCard } from "./organization-history";
import { PeopleCard } from "./organization-people-card";
import {
  LiftSuspensionModal,
  SuspendOrganizationModal,
} from "./suspension-modals";
import { useIsOperator, useOperatorOrganization } from "./use-operator";

/** Which write the Operator opened. */
type Acting = "suspend" | "lift" | "enterprise" | "abuse";

/**
 * One Organization's detail page under the Operator page (ADR-0100,
 * prototype Detail B): its name, State, Enterprise and the writes in the
 * header, a suspension's reason under it, and the short account facts,
 * Billing and Usage, in the rail. The main column holds the long, growing
 * lists, People and Operator history.
 *
 * Account facts only, as the list (ADR-0050). Like the Operator page it is
 * the console's not-found screen for anybody but an Operator and on a
 * Self-hosted instance. An Organization id that names nothing is a bad id,
 * which the design system answers with `Outcome` in place, not `notFound()`.
 */
export function OrganizationDetail({
  organizationId,
}: {
  organizationId: string;
}) {
  const { operator, pending } = useIsOperator();
  const detail = useOperatorOrganization(organizationId, operator);
  const arrival = useArrival(pending || detail.isPending);

  if (pending) return <Pending />;
  if (!operator) notFound();
  // error → isPending (§3.5): a refusal is never painted as loading.
  if (detail.error) {
    if (detail.error instanceof ApiError && detail.error.status === 404) {
      return <OrganizationNotFound />;
    }
    return (
      <Page>
        <BackLink />
        <SectionFailed
          title="Organization"
          error={detail.error}
          onRetry={() => void detail.refetch()}
        />
      </Page>
    );
  }
  if (detail.isPending) return <Pending />;

  return (
    <Page className={cn("flex flex-col gap-5", arrival)}>
      <Detail organization={detail.data} />
    </Page>
  );
}

function Detail({
  organization,
}: {
  organization: OperatorOrganizationDetail;
}) {
  const [acting, setActing] = useState<Acting | null>(null);
  const close = (open: boolean) => !open && setActing(null);
  const owner = personName({
    name: organization.ownerName,
    email: organization.ownerEmail,
  });

  return (
    <>
      <div>
        <BackLink />
        <PageHeader
          className="mb-0"
          title={organization.name}
          icon="building"
          badges={
            <>
              <StateValue state={organization.state} />
              {organization.enterprise ? (
                <Chip variant="brand">Enterprise</Chip>
              ) : null}
            </>
          }
          lede={`Account facts, people and Operator history for the Organization ${owner} owns.`}
          actions={
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setActing("abuse")}
              >
                Forward abuse report
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setActing("enterprise")}
              >
                Enterprise
              </Button>
              {organization.suspension ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActing("lift")}
                >
                  Lift suspension
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="dngr"
                  onClick={() => setActing("suspend")}
                >
                  Suspend
                </Button>
              )}
            </>
          }
        />
      </div>
      <SuspensionNote organization={organization} />
      <Cols
        asideLabel="Account facts"
        aside={
          <>
            <BillingCard organization={organization} />
            <UsageCard organization={organization} />
          </>
        }
      >
        <PeopleCard organization={organization} />
        <HistoryCard organization={organization} />
      </Cols>

      {acting === "suspend" ? (
        <SuspendOrganizationModal
          organization={organization}
          open
          onOpenChange={close}
        />
      ) : null}
      {acting === "lift" ? (
        <LiftSuspensionModal
          organization={organization}
          open
          onOpenChange={close}
        />
      ) : null}
      {acting === "enterprise" ? (
        <EnterpriseModal
          organization={organization}
          open
          onOpenChange={close}
        />
      ) : null}
      {acting === "abuse" ? (
        <ForwardAbuseReportModal
          organization={organization}
          open
          onOpenChange={close}
        />
      ) : null}
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/settings/operator"
      className="mb-3 inline-flex items-center gap-1.5 text-ui text-tx-2 transition-colors duration-100 hover:text-tx"
    >
      <Icon name="back" size={15} />
      Organizations
    </Link>
  );
}

/** An Organization id that names nothing: deleted, or mistyped. */
function OrganizationNotFound() {
  return (
    <Outcome
      tone="info"
      icon="search"
      title="That Organization is not here."
      action={
        <LinkButton href="/settings/operator" variant="pri">
          Go to Organizations
        </LinkButton>
      }
    >
      It may have been deleted, or the address may be mistyped. Organizations
      lists every one there is.
    </Outcome>
  );
}

function Pending() {
  return (
    <Page>
      <BackLink />
      <SectionPending title="Organization" rows={6} />
    </Page>
  );
}
