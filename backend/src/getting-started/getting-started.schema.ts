import { relations } from 'drizzle-orm';
import { pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { user } from '../auth/auth.schema';
import { isoTimestamp, nanoidPk } from '../db/columns';
import { organization } from '../organizations/organizations.schema';

/**
 * One person's dismissal of the **Getting started checklist** in one
 * Organization (spec #205). A row means "hidden for them, there"; Show
 * Getting started on Help & support deletes it. Per person and per
 * Organization rather than a flag on either, because an Owner who dismisses
 * it has not dismissed it for the other Admins, nor in their other
 * Organizations.
 *
 * Nothing else is stored: whether each step is done is read from the
 * Organization's own rows every time (`getting-started-steps.ts`), never
 * written down, so the list cannot fall out of step with what it describes.
 */
export const gettingStartedDismissal = pgTable(
  'getting_started_dismissal',
  {
    gettingStartedDismissalId: nanoidPk('getting_started_dismissal_id'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    createdAt: isoTimestamp('created_at'),
  },
  (table) => [
    // One per person per Organization: a second Dismiss is the same one.
    uniqueIndex('getting_started_dismissal_user_organization_unique').on(
      table.userId,
      table.organizationId,
    ),
  ],
);

export const gettingStartedDismissalRelations = relations(
  gettingStartedDismissal,
  ({ one }) => ({
    user: one(user, {
      fields: [gettingStartedDismissal.userId],
      references: [user.id],
    }),
    organization: one(organization, {
      fields: [gettingStartedDismissal.organizationId],
      references: [organization.id],
    }),
  }),
);

export type GettingStartedDismissal =
  typeof gettingStartedDismissal.$inferSelect;
