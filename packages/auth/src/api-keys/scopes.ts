/**
 * API key scopes. A key belongs to one workspace and has one scope, stored as
 * the Better Auth permissions of the key:
 *
 * - `read`: reads templates.
 * - `write`: reads and writes templates (create, update, delete).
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

/** The template actions each scope grants. */
const SCOPE_PERMISSIONS: Readonly<Record<ApiKeyScope, Readonly<Record<'template', readonly ('read' | 'create' | 'update' | 'delete')[]>>>> = {
	read: { template: ['read'] },
	write: { template: ['read', 'create', 'update', 'delete'] },
};

/** The permissions stored on a key of `scope`. */
export function permissionsOf(scope: ApiKeyScope): Record<string, string[]> {
	return { template: [...SCOPE_PERMISSIONS[scope].template] };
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
 * Whether a scope grants every action of a permission. Only template actions
 * can be granted to API keys.
 *
 * @param scope - The key's scope.
 * @param permission - The actions to check, e.g. `{ template: ['update'] }`.
 */
export function scopeAllows(scope: ApiKeyScope, permission: WorkspacePermission): boolean {
	const granted = new Set<string>(SCOPE_PERMISSIONS[scope].template);
	return Object.entries(permission).every(([resource, actions]) => resource === 'template' && actions.every(action => granted.has(action)));
}
