/**
 * The app's handles on the soft-deletable tables: Drizzle tables over their
 * `live_*` views (see `soft-delete.ts`). Selects never see deleted rows,
 * inserts and updates reach the table, and deletes set `deleted_at`.
 *
 * They are exported by `@templr/database/schema` under the table names
 * (`user`, `templates`…), so the app and Better Auth use them by default.
 * They are not part of drizzle-kit's schema (`tables.ts`): the views are
 * created by the migrations.
 *
 * @module
 */

import { relations } from 'drizzle-orm';
import { assetColumns, assetFolderColumns } from './assets';
import { account, apikeyColumns, invitation, memberColumns, organization, session, userColumns } from './auth';
import { brandKitColumns } from './brand-kits';
import { componentColumns } from './components';
import { liveTable } from './soft-delete';
import { templateVersionColumns } from './template-versions';
import { templateColumns } from './templates';

/** The users that are not deleted. */
export const user = liveTable('user', userColumns());

/** The API keys that are not revoked. */
export const apikey = liveTable('apikey', apikeyColumns());

/** The current memberships. */
export const member = liveTable('member', memberColumns());

/** The templates that are not deleted. */
export const templates = liveTable('templates', templateColumns());

/** The published versions of the templates that are not deleted. */
export const templateVersions = liveTable('template_versions', templateVersionColumns());

/** The components that are not deleted. */
export const components = liveTable('components', componentColumns());

/** The brand kits that are not deleted. */
export const brandKits = liveTable('brand_kits', brandKitColumns());

/** The assets that are not deleted. */
export const assets = liveTable('assets', assetColumns());

/** The asset folders that are not deleted. */
export const assetFolders = liveTable('asset_folders', assetFolderColumns());

export const userRelations = relations(user, ({ many }) => ({
	sessions: many(session),
	accounts: many(account),
	members: many(member),
	invitations: many(invitation),
}));

export const sessionRelations = relations(session, ({ one }) => ({
	user: one(user, {
		fields: [session.userId],
		references: [user.id],
	}),
}));

export const accountRelations = relations(account, ({ one }) => ({
	user: one(user, {
		fields: [account.userId],
		references: [user.id],
	}),
}));

export const organizationRelations = relations(organization, ({ many }) => ({
	members: many(member),
	invitations: many(invitation),
}));

export const memberRelations = relations(member, ({ one }) => ({
	organization: one(organization, {
		fields: [member.organizationId],
		references: [organization.id],
	}),
	user: one(user, {
		fields: [member.userId],
		references: [user.id],
	}),
}));

export const invitationRelations = relations(invitation, ({ one }) => ({
	organization: one(organization, {
		fields: [invitation.organizationId],
		references: [organization.id],
	}),
	user: one(user, {
		fields: [invitation.inviterId],
		references: [user.id],
	}),
}));
