import type { Metadata } from "next";

import { OrganizationDetail } from "@/features/operator/organization-detail";

/**
 * One Organization's detail page under the Operator page (ADR-0100). Not a
 * settings section of its own: the Operator page's list links here.
 */
type Props = { params: Promise<{ organizationId: string }> };

export const metadata: Metadata = { title: "Organization" };

export default async function Page({ params }: Props) {
  const { organizationId } = await params;
  return <OrganizationDetail organizationId={organizationId} />;
}
