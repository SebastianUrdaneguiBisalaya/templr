/**
 * Component operations of the web app, shared by Server Actions (writes) and
 * Server Components (reads). The user always comes from the session; the
 * role and the workspace are checked by `@templr/components`. Successful
 * writes refresh the current page, so the Server Components that read
 * components render the change.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as componentsPackage from '@templr/components';
import type { CreateComponentInput, UpdateComponentInput } from '@templr/components';
import { componentListQuerySchema } from '@templr/components/schemas';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/components` functions the operations use. */
export type ComponentsApi = Pick<typeof componentsPackage, 'createComponent' | 'deleteComponent' | 'getComponent' | 'listComponents' | 'previewComponent' | 'updateComponent'>;

/** What the operations depend on. */
export interface ComponentOperationsDeps extends SessionDeps {
	/** The components package. */
	readonly components: ComponentsApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here. Ids
 * are checked by the package (malformed or inaccessible ids return
 * `not_found`), and so are component names and documents.
 */
const workspaceArgs = z.object({ workspaceId: z.string() });
const componentArgs = workspaceArgs.extend({ componentId: z.string() });
const listArgs = workspaceArgs.extend({ query: componentListQuerySchema.prefault({}) });

/** `cursor` and `limit` of a component list, both optional. */
export type ComponentListQueryInput = z.input<typeof componentListQuerySchema>;

/**
 * Creates the component operations.
 *
 * @param deps - The session reader, the page refresh and the components package.
 */
export function componentOperations(deps: ComponentOperationsDeps) {
	const { components } = deps;
	const { read: run, write } = sessionRunners(deps);

	return {
		/** Creates a component. Requires `template:create`. */
		create: (workspaceId: string, input: CreateComponentInput) => write(workspaceArgs, { workspaceId }, (userId, args) => components.createComponent(userId, args.workspaceId, input)),

		/** Deletes a component. Requires `template:delete`. */
		delete: (workspaceId: string, componentId: string) =>
			write(componentArgs, { componentId, workspaceId }, (userId, args) => components.deleteComponent(userId, args.workspaceId, args.componentId)),

		/** Reads a component with its document. Requires `template:read`. */
		get: (workspaceId: string, componentId: string) => run(componentArgs, { componentId, workspaceId }, (userId, args) => components.getComponent(userId, args.workspaceId, args.componentId)),

		/** Lists the workspace's components by last update, newest first unless `order` is `asc`. Requires `template:read`. */
		list: (workspaceId: string, query?: ComponentListQueryInput) => run(listArgs, { query, workspaceId }, (userId, args) => components.listComponents(userId, args.workspaceId, args.query)),

		/** Renders a component to email HTML with its current content, e.g. to show it inside a template. Requires `template:read`. */
		preview: (workspaceId: string, componentId: string) =>
			run(componentArgs, { componentId, workspaceId }, (userId, args) => components.previewComponent(userId, args.workspaceId, args.componentId)),

		/** Updates the name, the document or both. Requires `template:update`. */
		update: (workspaceId: string, componentId: string, input: UpdateComponentInput) =>
			write(componentArgs, { componentId, workspaceId }, (userId, args) => components.updateComponent(userId, args.workspaceId, args.componentId, input)),
	};
}

/** The component operations. */
export type ComponentOperations = ReturnType<typeof componentOperations>;
