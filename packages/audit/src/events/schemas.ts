/**
 * The audit events Templr records, their actors and their details. Pure:
 * no database, so any package can import it.
 *
 * @module
 */

import { z } from 'zod';

/** Every recorded action and the resource it applies to. */
export const AUDIT_ACTIONS = {
	'api_key.created': 'api_key',
	'api_key.rate_limit_changed': 'api_key',
	'api_key.revoked': 'api_key',
	'asset.deleted': 'asset',
	'asset.uploaded': 'asset',
	'asset_folder.created': 'asset_folder',
	'asset_folder.deleted': 'asset_folder',
	'asset_folder.renamed': 'asset_folder',
	'brand_kit.created': 'brand_kit',
	'brand_kit.default_changed': 'brand_kit',
	'brand_kit.deleted': 'brand_kit',
	'brand_kit.updated': 'brand_kit',
	'component.created': 'component',
	'component.deleted': 'component',
	'component.updated': 'component',
	'invitation.sent': 'invitation',
	'member.removed': 'member',
	'member.role_changed': 'member',
	'template.created': 'template',
	'template.deleted': 'template',
	'template.published': 'template',
	'template.updated': 'template',
	'workspace.ownership_transferred': 'workspace',
	'workspace.rate_limit_changed': 'workspace',
} as const;

/** A recorded action, e.g. `template.published`. */
export type AuditAction = keyof typeof AUDIT_ACTIONS;

/** The kind of resource an action applies to. */
export type AuditResourceType = (typeof AUDIT_ACTIONS)[AuditAction];

/** Who acted: a member signed in to the app, or an API key. */
export type AuditActor = { readonly type: 'user'; readonly id: string } | { readonly type: 'api_key'; readonly id: string };

/** A detail value: text, a number, a flag or nothing. */
export type AuditMetadataValue = string | number | boolean | null;

/** Non-secret details of an event, e.g. `{ name: 'Welcome', version: 3 }`. */
export type AuditMetadata = Readonly<Record<string, AuditMetadataValue>>;

/** An event to record. */
export interface AuditEventInput {
	readonly action: AuditAction;
	readonly actor: AuditActor;
	/**
	 * Skips the event when the same actor already recorded the same action on
	 * the same resource within {@link AUDIT_COALESCE_WINDOW_MS}, e.g. the
	 * autosaves of an editing session, which would otherwise record one event each.
	 */
	readonly coalesce?: boolean;
	readonly metadata?: AuditMetadata;
	readonly resourceId: string;
	readonly workspaceId: string;
}

/** How long after an event a coalescing event of the same actor, action and resource is skipped: 15 minutes. */
export const AUDIT_COALESCE_WINDOW_MS = 15 * 60 * 1000;

/** The longest text kept in a detail. */
export const MAX_METADATA_TEXT_LENGTH = 200;

/**
 * Detail keys that are never stored, whatever the caller passes: anything
 * that names a key, a code, a password, a token, a secret, a cookie or a header.
 */
const SECRET_KEY_PATTERN = /key|otp|code|pass|token|secret|cookie|authorization|header/i;

export const auditMetadataSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]));

/**
 * Keeps only safe details: drops keys that may name secrets and shortens long text.
 *
 * @param metadata - The details passed by the caller.
 */
export function sanitizeMetadata(metadata: AuditMetadata = {}): AuditMetadata {
	return Object.fromEntries(
		Object.entries(metadata)
			.filter(([key]) => !SECRET_KEY_PATTERN.test(key))
			.map(([key, value]) => [key, typeof value === 'string' ? value.slice(0, MAX_METADATA_TEXT_LENGTH) : value])
	);
}

/**
 * The actor of a session user.
 *
 * @param userId - The session user's id.
 */
export function userActor(userId: string): AuditActor {
	return { id: userId, type: 'user' };
}

/**
 * The actor of an API key.
 *
 * @param keyId - The key's id (never the key itself).
 */
export function apiKeyActor(keyId: string): AuditActor {
	return { id: keyId, type: 'api_key' };
}
