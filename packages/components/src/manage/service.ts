/**
 * Create, read, list, update and delete components over their dependencies
 * (the workspace access check, the stored rows and the audit log), so the
 * rules run without a database in tests. Every operation checks the caller's
 * access first, then passes the authorized workspace to every query;
 * components of other workspaces are reported as `not_found`. Every change is
 * recorded in the audit log.
 *
 * @module
 */

import { type AuditEventInput, userActor } from '@templr/audit/events';
import type { WorkspacePermission } from '@templr/auth/permissions';
import type { Page, SortablePageQuery } from '@templr/database/pagination';
import { sanitizeHtmlBlocks } from '@templr/render/html';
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
	/** A page of the workspace's components without documents, by last update in `query.order`. */
	readonly list: (workspaceId: string, query: SortablePageQuery) => Promise<Page<ComponentSummary>>;
	/** Deletes the component with this id in the workspace and returns its id and name, or `undefined`. */
	readonly remove: (workspaceId: string, id: string) => Promise<{ readonly id: string; readonly name: string } | undefined>;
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
	/** Records audit events (`recordAuditEvent`); never fails. */
	readonly record: (event: AuditEventInput) => Promise<void>;
	/** Renders a component document to email HTML (`renderTemplate` of `@templr/templates`). */
	readonly render: (document: TemplateDocument) => Promise<ComponentsResult<{ readonly html: string }>>;
	/** The stored components. */
	readonly repository: ComponentRepository;
}

/** A component rendered to email HTML, e.g. to show it inside a template. */
export interface RenderedComponent {
	readonly html: string;
	readonly id: string;
	readonly name: string;
}

/** The id of a deleted component. */
export interface DeletedComponent {
	readonly id: string;
}

const notFound = () => failure(new ComponentsError('not_found', 'Component not found.'));

/**
 * Creates the components service.
 *
 * @param deps - The access check, the stored components, the renderer and the audit log.
 */
export function componentService(deps: ComponentServiceDeps) {
	const { repository } = deps;
	const authorize = (userId: string, workspaceId: string, operation: ComponentOperation) => deps.authorize(userId, workspaceId, COMPONENT_PERMISSIONS[operation]);

	/** Validates a row, or reports a missing one as `not_found`. */
	const fromRow = (row: ComponentRow | undefined): ComponentsResult<Component> => (row === undefined ? notFound() : toComponent(row));

	/**
	 * Reads a component with its document. Requires `template:read`.
	 *
	 * @param userId - The session user's id; never from the client.
	 * @param workspaceId - The workspace from the request.
	 * @param componentId - The component from the request.
	 * @returns The component, an access error, or `not_found` when it does not exist or belongs to another workspace.
	 */
	async function get(userId: string, workspaceId: string, componentId: string): Promise<ComponentsResult<Component>> {
		const workspace = await authorize(userId, workspaceId, 'get');
		if (!workspace.ok) return workspace;

		const id = parseComponentId(componentId);
		if (!id.ok) return id;

		const row = await attempt('Could not read the component.', () => repository.find(workspace.data, id.data));
		return row.ok ? fromRow(row.data) : row;
	}

	return {
		/**
		 * Creates a component. Requires `template:create` (`viewer` gets `forbidden`). Recorded
		 * as `component.created`.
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

			const row = await attempt('Could not create the component.', () => repository.insert({ ...parsed.data, document: sanitizeHtmlBlocks(parsed.data.document), workspaceId: workspace.data }));
			if (!row.ok) return row;
			await deps.record({ action: 'component.created', actor: userActor(userId), metadata: { name: row.data.name }, resourceId: row.data.id, workspaceId: workspace.data });
			return toComponent(row.data);
		},

		get,

		/**
		 * Renders a component to email HTML with its current content. Requires
		 * `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param componentId - The component from the request.
		 * @returns The rendered component, an access error, `not_found`, `invalid_document` or `render_failed`.
		 */
		async preview(userId: string, workspaceId: string, componentId: string): Promise<ComponentsResult<RenderedComponent>> {
			const component = await get(userId, workspaceId, componentId);
			if (!component.ok) return component;
			const rendered = await deps.render(component.data.document);
			return rendered.ok ? success({ html: rendered.data.html, id: component.data.id, name: component.data.name }) : rendered;
		},

		/**
		 * Lists the components of a workspace without their documents, by last
		 * update in `query.order`. Requires `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param query - The parsed `cursor`, `limit` and `order` (`componentListQuerySchema`).
		 */
		async list(userId: string, workspaceId: string, query: SortablePageQuery): Promise<ComponentsResult<Page<ComponentSummary>>> {
			const workspace = await authorize(userId, workspaceId, 'list');
			if (!workspace.ok) return workspace;
			return await attempt('Could not list the components.', () => repository.list(workspace.data, query));
		},

		/**
		 * Lists the components of a workspace like {@link list}, without
		 * checking access. Callers must have authorized the workspace already,
		 * e.g. with `requireApiKey` or `requireMcpAccess`, whose `workspaceId`
		 * is safe to pass here.
		 *
		 * @param workspaceId - An authorized workspace id.
		 * @param query - The parsed `cursor`, `limit` and `order` (`componentListQuerySchema`).
		 */
		async read(workspaceId: string, query: SortablePageQuery): Promise<ComponentsResult<Page<ComponentSummary>>> {
			return await attempt('Could not list the components.', () => repository.list(workspaceId, query));
		},

		/**
		 * Updates the name, the document or both. Requires `template:update`
		 * (`viewer` gets `forbidden`). Recorded as `component.updated`.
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

			// The name before a rename, for the audit log.
			const previous = parsed.data.name === undefined ? success(undefined) : await attempt('Could not read the component.', () => repository.find(workspace.data, id.data));
			if (!previous.ok) return previous;
			if (parsed.data.name !== undefined && previous.data === undefined) return notFound();
			const previousName = previous.data?.name;

			const row = await attempt('Could not update the component.', () =>
				repository.update(workspace.data, id.data, parsed.data.document === undefined ? parsed.data : { ...parsed.data, document: sanitizeHtmlBlocks(parsed.data.document) })
			);
			if (!row.ok) return row;
			if (row.data === undefined) return notFound();
			const renamed = previousName !== undefined && previousName !== row.data.name;
			await deps.record({
				action: 'component.updated',
				actor: userActor(userId),
				// Autosaves of the document coalesce into one event per editing session; renames are always recorded.
				coalesce: !renamed,
				metadata: { documentChanged: parsed.data.document !== undefined, name: row.data.name, ...(renamed ? { previousName } : {}) },
				resourceId: row.data.id,
				workspaceId: workspace.data,
			});
			return toComponent(row.data);
		},

		/**
		 * Deletes a component. Requires `template:delete` (`viewer` gets `forbidden`). Recorded
		 * as `component.deleted`.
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
			if (deleted.data === undefined) return notFound();
			await deps.record({ action: 'component.deleted', actor: userActor(userId), metadata: { name: deleted.data.name }, resourceId: deleted.data.id, workspaceId: workspace.data });
			return success({ id: deleted.data.id });
		},
	};
}

/** The components service. */
export type ComponentService = ReturnType<typeof componentService>;
