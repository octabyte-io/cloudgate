import { Card } from "@/components/console/card";
import { DataTable, type Column } from "@/components/console/data-table";
import { RowSub, RowTime } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { Chip } from "@/components/console/chip";
import type {
  OperatorOrganizationDetail,
  OperatorOrganizationPerson,
  OperatorSignInMethod,
} from "@/lib/api/endpoints/operator";
import { personName } from "@/lib/format/person";

import { LastSignIn, NOT_VERIFIED } from "./organization-facts";

const METHOD_LABELS: Record<OperatorSignInMethod, string> = {
  password: "Password",
  sso: "SSO",
};

/** "Password", "SSO", "Password and SSO", or "None" with no account row. */
function signInOf(person: OperatorOrganizationPerson): React.ReactNode {
  if (person.signInMethods.length === 0) {
    return <span className="text-tx-3">None</span>;
  }
  return person.signInMethods
    .map((method) => METHOD_LABELS[method])
    .join(" and ");
}

const COLUMNS: Column<OperatorOrganizationPerson>[] = [
  {
    id: "person",
    head: "Person",
    tone: "key",
    compare: (a, b) => personName(a).localeCompare(personName(b)),
    cell: (person) => (
      <div className="min-w-0">
        <div className="text-tx">{personName(person)}</div>
        {person.name ? (
          <RowSub title={person.email}>{person.email}</RowSub>
        ) : null}
        {/* Under the address it is about, and only when unverified: as a
            column it pushed the table past the main column's width. */}
        {person.emailVerified ? null : (
          <div className="mt-1">
            <StatusPill mark={NOT_VERIFIED} />
          </div>
        )}
      </div>
    ),
  },
  { id: "role", head: "Role", cell: (person) => <Chip>{person.role}</Chip> },
  { id: "method", head: "Sign-in", cell: signInOf },
  {
    id: "two-factor",
    head: "2FA",
    cell: (person) =>
      person.twoFactorEnabled ? "On" : <span className="text-tx-3">Off</span>,
  },
  {
    id: "last-sign-in",
    head: "Last sign-in",
    // No sign-in sorts below every recorded one, so it ends the newest-first list.
    compare: (a, b) =>
      (a.lastSignInAt ?? "").localeCompare(b.lastSignInAt ?? ""),
    cell: (person) => <LastSignIn iso={person.lastSignInAt} />,
  },
  {
    id: "joined",
    head: "Joined",
    compare: (a, b) => a.joinedAt.localeCompare(b.joinedAt),
    cell: (person) => <RowTime iso={person.joinedAt} />,
  },
];

/**
 * Every person member, never an Agent (ADR-0100): who actually uses the
 * account and how they sign in, newest last sign-in first. Account facts
 * only; nothing here is editable.
 */
export function PeopleCard({
  organization,
}: {
  organization: OperatorOrganizationDetail;
}) {
  const { people } = organization;
  return (
    <Card aria-label="People">
      <Card.Header
        title="People"
        // Person members only: an Agent is a member too, but has no
        // email, sign-in or 2FA to show, so it is left out (ADR-0100).
        sub={`${people.length} ${people.length === 1 ? "person" : "people"} in this Organization.`}
        headingLevel={2}
      />
      <Card.Body flush>
        <DataTable
          label="People in this Organization"
          columns={COLUMNS}
          rows={people}
          getRowId={(person) => person.id}
          defaultSort={{ id: "last-sign-in", dir: "desc" }}
        />
      </Card.Body>
    </Card>
  );
}
