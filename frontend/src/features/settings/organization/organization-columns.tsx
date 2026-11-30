import { Chip } from "@/components/console/chip";
import { CopyButton } from "@/components/console/copy-button";
import type { Column } from "@/components/console/data-table";
import { RowSub } from "@/components/console/rows/cells";
import { Menu } from "@/components/console/menu";
import { Button } from "@/components/ui/button";
import type { OrganizationMembership } from "@/lib/api/endpoints/organizations";
import { Icon } from "@/lib/design/icons";

/**
 * One row per membership, and three actions that depend on where you already are.
 *
 * **Delete is deliberately not one of them** — it belongs to the active
 * Organization only, for the reason `organizations-section.tsx` gives, so another
 * Organization's row offers **Switch to it** and the destructive control appears
 * once you are looking at the thing.
 *
 * The owner rule is the backend's and is not re-derived: `assertOwner` passes if
 * you are `organization.ownerId` **or** hold the `owner` member role, and both are
 * on the row `GET /organizations` returns.
 */
export function organizationColumns({
  organizationId,
  busyId,
  onSwitch,
  onMakeDefault,
  onRename,
}: {
  organizationId: string | null;
  busyId: string | null;
  onSwitch: (id: string) => void;
  onMakeDefault: (row: OrganizationMembership) => void;
  onRename: (row: OrganizationMembership) => void;
}): Column<OrganizationMembership>[] {
  return [
    {
      id: "name",
      head: "Organization",
      tone: "key",
      cell: (row) => (
        <span className="block min-w-0">
          <span className="flex flex-wrap items-center gap-1.75">
            {row.name}
            {row.id === organizationId ? (
              <Chip variant="brand">You are here</Chip>
            ) : null}
            {row.member.isDefault ? <Chip>Default</Chip> : null}
          </span>
          {/* The id and its copy control sit together: a copy button in a
              column of its own read as an unlabelled action at phone width,
              where the stacked row gave it a blank label. */}
          <span className="flex min-w-0 items-center gap-1">
            <RowSub mono>{row.id}</RowSub>
            <CopyButton
              value={row.id}
              label={`id of ${row.name}`}
              size="icon-xs"
              className="-my-1 text-tx-3"
            />
          </span>
        </span>
      ),
      compare: (a, b) => a.name.localeCompare(b.name),
    },
    {
      id: "role",
      head: "Your role",
      cell: (row) => <Chip>{row.member.role}</Chip>,
    },
    {
      id: "actions",
      head: <span className="sr-only">Actions</span>,
      className: "w-40",
      cell: (row) => {
        const busy = busyId === row.id;
        const here = row.id === organizationId;
        const canRename =
          row.ownerId === row.member.userId || row.member.role === "owner";
        const canMakeDefault = !row.member.isDefault;
        // Switching is what this list is for, so it stays a button on the row;
        // the two rarer changes go behind the row menu, the console's shape for
        // a row with more than one action (the Environments and Projects lists).
        return (
          <span className="flex items-center justify-end gap-1.5">
            {here ? null : (
              <Button
                type="button"
                size="xs"
                disabled={busy}
                aria-busy={busy || undefined}
                onClick={() => onSwitch(row.id)}
              >
                Switch to it
              </Button>
            )}
            {canMakeDefault || canRename ? (
              <Menu
                align="end"
                trigger={
                  <Button size="icon-xs" aria-label={`Actions for ${row.name}`}>
                    <Icon name="sliders" size={15} />
                  </Button>
                }
              >
                <Menu.Group label={row.name}>
                  {canMakeDefault ? (
                    <Menu.Item
                      icon="star"
                      disabled={busy}
                      onClick={() => !busy && onMakeDefault(row)}
                    >
                      Make default
                    </Menu.Item>
                  ) : null}
                  {canRename ? (
                    <Menu.Item icon="pencil" onClick={() => onRename(row)}>
                      Rename
                    </Menu.Item>
                  ) : null}
                </Menu.Group>
              </Menu>
            ) : null}
          </span>
        );
      },
    },
  ];
}
