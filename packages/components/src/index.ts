/**
 * `@templr/components`: reusable components (e.g. a header or a footer that
 * does not change) of each workspace. A component has a name and a document,
 * the same TipTap JSON as templates, and cannot contain another component.
 * Every operation checks the caller's workspace access with the template
 * roles and returns a {@link ComponentsResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { createComponent } from '@templr/components';
 *
 * const created = await createComponent(session.data.user.id, params.workspaceId, { document, name: 'Footer' });
 * if (!created.ok) return toResponse(created.error); // 404 / 403 / 400
 * ```
 *
 * @packageDocumentation
 */

export { ComponentsError, type ComponentsErrorCode, type ComponentsFailure, type ComponentsResult } from './errors';
export { createComponent, deleteComponent, getComponent, listComponents, previewComponent, readComponents, updateComponent } from './manage/manage';
export { COMPONENT_PERMISSIONS, type ComponentOperation, fromAuthError } from './manage/permissions';
export {
	type Component,
	type ComponentSummary,
	type CreateComponentInput,
	componentDocumentSchema,
	componentIdSchema,
	componentListQuerySchema,
	componentNameSchema,
	createComponentInputSchema,
	MAX_COMPONENT_NAME_LENGTH,
	type UpdateComponentInput,
	updateComponentInputSchema,
} from './manage/schemas';
export { type ComponentRepository, type ComponentService, type ComponentServiceDeps, componentService, type DeletedComponent, type RenderedComponent } from './manage/service';
