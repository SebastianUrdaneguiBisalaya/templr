/**
 * The UI authorization of the platform, built on `@useguardrail/core` and
 * `@useguardrail/react`. Every action and resource is typed from the workspace
 * permission matrix of `@templr/auth`, so `<Can>` and `useCan` only accept
 * what the backend knows.
 *
 * Client-side permissions only decide what the interface shows; the backend
 * enforces every action anyway.
 *
 * @module
 */

import { ROLE_PERMISSIONS, WORKSPACE_STATEMENTS } from '@templr/auth/permissions';
import { forSchema as forCoreSchema } from '@useguardrail/core';
import { forSchema as forReactSchema } from '@useguardrail/react';

type Statements = typeof WORKSPACE_STATEMENTS;

/** Each resource of the workspace with the actions that can be authorized on it, e.g. `template: 'read' | 'update' | …`. */
export type AppSchema = { readonly [Resource in keyof Statements]: Statements[Resource][number] };

/** A resource type of {@link AppSchema}, e.g. `template`. */
export type AppResource = keyof AppSchema;

/** One action on one resource type, e.g. `{ action: 'read', resource: 'apiKey' }`. */
export type AppPermission = { readonly [Resource in AppResource]: { readonly action: AppSchema[Resource]; readonly resource: Resource } }[AppResource];

const core = forCoreSchema<AppSchema>();

/** The RBAC engine of the workspace roles, with the permissions of {@link ROLE_PERMISSIONS}. */
export const authorizationEngine = core.createEngine({
	evaluators: [
		core.createRbacEvaluator({
			roles: {
				admin: { permissions: ROLE_PERMISSIONS.admin },
				editor: { permissions: ROLE_PERMISSIONS.editor },
				owner: { permissions: ROLE_PERMISSIONS.owner },
				viewer: { permissions: ROLE_PERMISSIONS.viewer },
			},
		}),
	],
});

/** Creates the authorization store; the {@link AuthorizationProvider} of the platform owns one. */
export const createAuthorizationStore = core.createAuthorizationStore;

export const { AuthorizationProvider, Can, useAccess, useCan, useAuthorizationStore } = forReactSchema<AppSchema>();
