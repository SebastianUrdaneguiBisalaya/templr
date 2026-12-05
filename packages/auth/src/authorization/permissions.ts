/**
 * The workspace permission matrix: the single place that decides what each
 * role may do. Workspaces are Better Auth organizations, so the statements
 * extend the organization plugin's defaults.
 *
 * - `owner`: everything, including deleting the workspace and managing API keys.
 * - `admin`: everything except deleting the workspace; manages API keys.
 * - `editor`: reads and writes templates (create, update, delete).
 * - `viewer`: reads templates only.
 *
 * @module
 */

import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements, ownerAc } from 'better-auth/plugins/organization/access';

/** Every resource and the actions that can be authorized on it. */
export const WORKSPACE_STATEMENTS = {
	...defaultStatements,
	template: ['read', 'create', 'update', 'delete'],
	/** Managing the workspace API keys (checked by the Better Auth API key plugin). */
	apiKey: ['create', 'read', 'update', 'delete'],
	auditLog: ['read'],
	/** Managing the user's own Templr subscription and reading its payments; only workspace owners. The billing package checks it again. */
	billing: ['manage', 'read'],
} as const;

/** The Better Auth access controller of workspaces. */
export const accessControl = createAccessControl(WORKSPACE_STATEMENTS);

const TEMPLATE_ACTIONS = [...WORKSPACE_STATEMENTS.template];
const API_KEY_ACTIONS = [...WORKSPACE_STATEMENTS.apiKey];

/** The roles a workspace member can have, keyed by name. */
export const WORKSPACE_ROLES = {
	admin: accessControl.newRole({ ...adminAc.statements, apiKey: API_KEY_ACTIONS, auditLog: ['read'], template: TEMPLATE_ACTIONS }),
	editor: accessControl.newRole({ template: TEMPLATE_ACTIONS }),
	owner: accessControl.newRole({ ...ownerAc.statements, apiKey: API_KEY_ACTIONS, auditLog: ['read'], billing: ['manage', 'read'], template: TEMPLATE_ACTIONS }),
	viewer: accessControl.newRole({ template: ['read'] }),
};

/** A member's role in a workspace. */
export type WorkspaceRole = keyof typeof WORKSPACE_ROLES;

/** The role of whoever creates a workspace. */
export const CREATOR_ROLE: WorkspaceRole = 'owner';

type Statements = typeof WORKSPACE_STATEMENTS;

/** Actions to authorize, e.g. `{ template: ['update'] }`. Every listed action is required. */
export type WorkspacePermission = { readonly [Resource in keyof Statements]?: readonly Statements[Resource][number][] };

/** Whether `value` is a known role. */
export function isWorkspaceRole(value: string): value is WorkspaceRole {
	return Object.hasOwn(WORKSPACE_ROLES, value);
}

/**
 * Splits a Better Auth member role (one role or a comma-separated list) into
 * the known roles it contains.
 *
 * @param role - The `role` column of a member, e.g. `'editor'` or `'admin,editor'`.
 */
export function parseRoles(role: string): WorkspaceRole[] {
	return role
		.split(',')
		.map(part => part.trim())
		.filter(isWorkspaceRole);
}

/**
 * Whether any of the roles grants every action of the permission.
 *
 * @param roles - The member's roles.
 * @param permission - The actions to check.
 *
 * @example
 * ```ts
 * can(['editor'], { template: ['delete'] }); // true
 * can(['viewer'], { template: ['update'] }); // false
 * ```
 */
export function can(roles: readonly WorkspaceRole[], permission: WorkspacePermission): boolean {
	const request = Object.fromEntries(Object.entries(permission).map(([resource, actions]) => [resource, [...actions]]));
	return roles.some(role => WORKSPACE_ROLES[role].authorize(request).success);
}

/** A single permission written as `"<resource>:<action>"`, e.g. `"template:update"`. */
export type WorkspacePermissionString = { [Resource in keyof Statements]: `${Resource}:${Statements[Resource][number]}` }[keyof Statements];

/** Every `"<resource>:<action>"` of one resource. */
function permissionStringsOf<Resource extends keyof Statements>(resource: Resource): `${Resource}:${Statements[Resource][number]}`[] {
	return WORKSPACE_STATEMENTS[resource].map(action => `${resource}:${action}` as const);
}

/** The permission strings of every resource; the mapped type makes a missing resource a compile error. */
const PERMISSIONS_BY_RESOURCE: { readonly [Resource in keyof Statements]: readonly `${Resource}:${Statements[Resource][number]}`[] } = {
	ac: permissionStringsOf('ac'),
	apiKey: permissionStringsOf('apiKey'),
	auditLog: permissionStringsOf('auditLog'),
	billing: permissionStringsOf('billing'),
	invitation: permissionStringsOf('invitation'),
	member: permissionStringsOf('member'),
	organization: permissionStringsOf('organization'),
	team: permissionStringsOf('team'),
	template: permissionStringsOf('template'),
};

/** Every permission string of the matrix. */
const ALL_PERMISSIONS: readonly WorkspacePermissionString[] = Object.values(PERMISSIONS_BY_RESOURCE).flat();

/** Whether `role` grants the single permission `"<resource>:<action>"`. */
function grants(role: WorkspaceRole, permission: WorkspacePermissionString): boolean {
	const [resource = '', action = ''] = permission.split(':');
	return WORKSPACE_ROLES[role].authorize({ [resource]: [action] }).success;
}

/**
 * The permissions of each role as `"<resource>:<action>"` strings, derived from
 * {@link WORKSPACE_ROLES}. The web app feeds them to its UI authorization
 * (RBAC), so what the interface shows always matches what the server allows.
 *
 * @example
 * ```ts
 * ROLE_PERMISSIONS.viewer; // ['template:read']
 * ```
 */
export const ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, readonly WorkspacePermissionString[]>> = {
	admin: ALL_PERMISSIONS.filter(permission => grants('admin', permission)),
	editor: ALL_PERMISSIONS.filter(permission => grants('editor', permission)),
	owner: ALL_PERMISSIONS.filter(permission => grants('owner', permission)),
	viewer: ALL_PERMISSIONS.filter(permission => grants('viewer', permission)),
};
