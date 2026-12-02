/**
 * Create, read, list, update and delete components over their dependencies
 * (the workspace access check and the stored rows), so the rules run without
 * a database in tests. Every operation checks the caller's access first, then
 * passes the authorized workspace to every query; components of other
 * workspaces are reported as `not_found`.
 *
 * @module
 */

import type { WorkspacePermission } from '@templr/auth/permissions';
import type { Page, PageQuery } from '@templr/database/pagination';
import type { TemplateDocument } from '@templr/templates/schemas';
import { attempt, ComponentsError, type ComponentsResult, failure, success } from '../errors';
import { COMPONENT_PERMISSIONS, type ComponentOperation } from './permissions';
import {
	type Component,
	type ComponentRow,
	type ComponentSummary,
	type CreateComponentInput,
	parseComponentId,
	parseCreateComponentInput,
	parseUpdateComponentInput,
	toComponent,
	type UpdateComponentInput,
} from './schemas';

/** The stored components; every method filters by the given workspace. */
export interface ComponentRepository {
	/** The component with this id in the workspace, or `undefined`. */
	readonly find: (workspaceId: string, id: string) => Promise<ComponentRow | undefined>;
	/** Inserts a component and returns its row. */
	readonly insert: (values: { readonly document: TemplateDocument; readonly name: string; readonly workspaceId: string }) => Promise<ComponentRow>;
	/** A page of the workspace's components without documents, most recently updated first. */
	readonly list: (workspaceId: string, query: PageQuery) => Promise<Page<ComponentSummary>>;
	/** Deletes the component with this id in the workspace and returns its id, or `undefined`. */
	readonly remove: (workspaceId: string, id: string) => Promise<{ readonly id: string } | undefined>;
	/** Changes the component with this id in the workspace and returns its row, or `undefined`. */
	readonly update: (workspaceId: string, id: string, changes: { readonly document?: TemplateDocument; readonly name?: string }) => Promise<ComponentRow | undefined>;
}

/** What the service depends on. */
export interface ComponentServiceDeps {
	/**
	 * Checks that a user has a permission in a workspace (`requireWorkspaceAccess`)
	 * and returns the authorized workspace id; `not_found` for non-members,
	 * `forbidden` when the role lacks the permission.
	 */
	readonly authorize: (userId: string, workspaceId: string, permission: WorkspacePermission) => Promise<ComponentsResult<string>>;
	/** The stored components. */
	readonly repository: ComponentRepository;
}

/** The id of a deleted component. */
export interface DeletedComponent {
	readonly id: string;
}

const notFound = () => failure(new ComponentsError('not_found', 'Component not found.'));

/**
 * Creates the components service.
 *
 * @param deps - The access check and the stored components.
 */
export function componentService(deps: ComponentServiceDeps) {
	const { repository } = deps;
	const authorize = (userId: string, workspaceId: string, operation: ComponentOperation) => deps.authorize(userId, workspaceId, COMPONENT_PERMISSIONS[operation]);

	/** Validates a row, or reports a missing one as `not_found`. */
	const fromRow = (row: ComponentRow | undefined): ComponentsResult<Component> => (row === undefined ? notFound() : toComponent(row));

	return {
		/**
		 * Creates a component. Requires `template:create` (`viewer` gets `forbidden`).
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param input - The name and document of the component.
		 * @returns The new component, an access error, `invalid_input` or `invalid_document` (a component inside it included).
		 */
		async create(userId: string, workspaceId: string, input: CreateComponentInput): Promise<ComponentsResult<Component>> {
			const workspace = await authorize(userId, workspaceId, 'create');
			if (!workspace.ok) return workspace;

			const parsed = parseCreateComponentInput(input);
			if (!parsed.ok) return parsed;

			const row = await attempt('Could not create the component.', () => repository.insert({ ...parsed.data, workspaceId: workspace.data }));
			return row.ok ? toComponent(row.data) : row;
		},

		/**
		 * Reads a component with its document. Requires `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param componentId - The component from the request.
		 * @returns The component, an access error, or `not_found` when it does not exist or belongs to another workspace.
		 */
		async get(userId: string, workspaceId: string, componentId: string): Promise<ComponentsResult<Component>> {
			const workspace = await authorize(userId, workspaceId, 'get');
			if (!workspace.ok) return workspace;

			const id = parseComponentId(componentId);
			if (!id.ok) return id;

			const row = await attempt('Could not read the component.', () => repository.find(workspace.data, id.data));
			return row.ok ? fromRow(row.data) : row;
		},

		/**
		 * Lists the components of a workspace without their documents, most
		 * recently updated first. Requires `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param query - The parsed `cursor` and `limit` (`componentListQuerySchema`).
		 */
		async list(userId: string, workspaceId: string, query: PageQuery): Promise<ComponentsResult<Page<ComponentSummary>>> {
			const workspace = await authorize(userId, workspaceId, 'list');
			if (!workspace.ok) return workspace;
			return await attempt('Could not list the components.', () => repository.list(workspace.data, query));
		},

		/**
		 * Updates the name, the document or both. Requires `template:update`
		 * (`viewer` gets `forbidden`).
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param componentId - The component from the request.
		 * @param input - The fields to change; at least one.
		 * @returns The updated component, an access error, `not_found`, `invalid_input` or `invalid_document`.
		 */
		async update(userId: string, workspaceId: string, componentId: string, input: UpdateComponentInput): Promise<ComponentsResult<Component>> {
			const workspace = await authorize(userId, workspaceId, 'update');
			if (!workspace.ok) return workspace;

			const id = parseComponentId(componentId);
			if (!id.ok) return id;

			const parsed = parseUpdateComponentInput(input);
			if (!parsed.ok) return parsed;

			const row = await attempt('Could not update the component.', () => repository.update(workspace.data, id.data, parsed.data));
			return row.ok ? fromRow(row.data) : row;
		},

		/**
		 * Deletes a component. Requires `template:delete` (`viewer` gets `forbidden`).
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param componentId - The component from the request.
		 * @returns The deleted id, an access error or `not_found`.
		 */
		async delete(userId: string, workspaceId: string, componentId: string): Promise<ComponentsResult<DeletedComponent>> {
			const workspace = await authorize(userId, workspaceId, 'delete');
			if (!workspace.ok) return workspace;

			const id = parseComponentId(componentId);
			if (!id.ok) return id;

			const deleted = await attempt('Could not delete the component.', () => repository.remove(workspace.data, id.data));
			if (!deleted.ok) return deleted;
			return deleted.data === undefined ? notFound() : success(deleted.data);
		},
	};
}

/** The components service. */
export type ComponentService = ReturnType<typeof componentService>;
