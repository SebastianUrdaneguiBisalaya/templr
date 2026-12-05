/**
 * API key scopes and grants. A key belongs to one workspace, has
 * one scope over templates and, optionally, grants, all stored as
 * the Better Auth permissions of the key:
 *
 * - `read`: reads templates.
 * - `write`: reads and writes templates (create, update, delete).
 * - `audit` (grant): reads the workspace audit log.
 * - `billing` (grant): reads the payments of the workspace owner; only the owner can give it.
 *
 * Pure functions: no database or auth access.
 *
 * @module
 */

import { z } from 'zod';
import type { WorkspacePermission } from '../authorization/permissions';

/** Every scope a key can have. */
export const API_KEY_SCOPES = ['read', 'write'] as const;

export const apiKeyScopeSchema = z.enum(API_KEY_SCOPES);

/** The scope of an API key. */
export type ApiKeyScope = z.infer<typeof apiKeyScopeSchema>;

/** Every grant a key can have besides its scope. */
export const API_KEY_GRANTS = ['audit', 'billing'] as const;

export const apiKeyGrantSchema = z.enum(API_KEY_GRANTS);

/** A grant of an API key, e.g. `audit`. */
export type ApiKeyGrant = z.infer<typeof apiKeyGrantSchema>;

/** The permission a member needs to give each grant to a key: what the key may do, the creator must be able to do. */
export const GRANT_REQUIREMENTS: Readonly<Record<ApiKeyGrant, WorkspacePermission>> = {
	audit: { auditLog: ['read'] },
	billing: { billing: ['read'] },
};

/** The stored permission each grant gives. */
const GRANT_PERMISSIONS: Readonly<Record<ApiKeyGrant, { readonly resource: 'auditLog' | 'billing'; readonly action: 'read' }>> = {
	audit: { action: 'read', resource: 'auditLog' },
	billing: { action: 'read', resource: 'billing' },
};

/** The template actions each scope grants. */
const SCOPE_PERMISSIONS: Readonly<Record<ApiKeyScope, Readonly<Record<'template', readonly ('read' | 'create' | 'update' | 'delete')[]>>>> = {
	read: { template: ['read'] },
	write: { template: ['read', 'create', 'update', 'delete'] },
};

/**
 * The permissions stored on a key of `scope` with the given grants.
 *
 * @param scope - What the key may do with templates.
 * @param grants - Grants, e.g. `['audit']`.
 */
export function permissionsOf(scope: ApiKeyScope, grants: readonly ApiKeyGrant[] = []): Record<string, string[]> {
	const permissions: Record<string, string[]> = { template: [...SCOPE_PERMISSIONS[scope].template] };
	for (const granted of new Set(grants)) {
		const { action, resource } = GRANT_PERMISSIONS[granted];
		permissions[resource] = [...(permissions[resource] ?? []), action];
	}
	return permissions;
}

/**
 * The grants of a key from its stored permissions, in the order of {@link API_KEY_GRANTS}.
 *
 * @param permissions - The `permissions` of the Better Auth key.
 */
export function grantsOf(permissions: Readonly<Record<string, readonly string[]>> | null | undefined): ApiKeyGrant[] {
	return API_KEY_GRANTS.filter(grant => {
		const { action, resource } = GRANT_PERMISSIONS[grant];
		return permissions?.[resource]?.includes(action) ?? false;
	});
}

/**
 * The scope of a key from its stored permissions, or `null` when they do not
 * even grant reading templates.
 *
 * @param permissions - The `permissions` of the Better Auth key.
 */
export function scopeOf(permissions: Readonly<Record<string, readonly string[]>> | null | undefined): ApiKeyScope | null {
	const actions = new Set(permissions?.template ?? []);
	if (SCOPE_PERMISSIONS.write.template.every(action => actions.has(action))) return 'write';
	if (actions.has('read')) return 'read';
	return null;
}

/**
 * Whether a key's scope and grants allow every action of a
 * permission. Only template actions (by scope) and the actions of
 * {@link API_KEY_GRANTS} can be granted to API keys.
 *
 * @param scope - The key's scope.
 * @param permission - The actions to check, e.g. `{ template: ['update'] }` or `{ auditLog: ['read'] }`.
 * @param grants - The key's grants.
 */
export function scopeAllows(scope: ApiKeyScope, permission: WorkspacePermission, grants: readonly ApiKeyGrant[] = []): boolean {
	const granted = permissionsOf(scope, grants);
	return Object.entries(permission).every(([resource, actions]) => (actions ?? []).every(action => granted[resource]?.includes(action) ?? false));
}
