'use server';

/**
 * Server Actions for components, called from Client Components (the editor,
 * forms and buttons). Each one reads the user from the session, lets
 * `@templr/components` check the role and the workspace, and returns an
 * {@link ActionResult}. Writes refresh the current page on success.
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type { Component, CreateComponentInput, DeletedComponent, RenderedComponent, UpdateComponentInput } from '@templr/components';
import { componentsForRequest } from './server';

/** Lists a page of the workspace's components, most recently updated first; the template editor picks from them. Every role. */
export async function listComponentsAction(workspaceId: string, cursor?: string): ReturnType<typeof componentsForRequest.list> {
	return await componentsForRequest.list(workspaceId, { cursor });
}

/** Renders a component with its current content, to show it inside a template. Every role. */
export async function previewComponentAction(workspaceId: string, componentId: string): Promise<ActionResult<RenderedComponent>> {
	return await componentsForRequest.preview(workspaceId, componentId);
}

/** Creates a component in the workspace. Not allowed for viewers. */
export async function createComponentAction(workspaceId: string, input: CreateComponentInput): Promise<ActionResult<Component>> {
	return await componentsForRequest.create(workspaceId, input);
}

/** Renames a component, saves its document, or both. Not allowed for viewers. */
export async function updateComponentAction(workspaceId: string, componentId: string, input: UpdateComponentInput): Promise<ActionResult<Component>> {
	return await componentsForRequest.update(workspaceId, componentId, input);
}

/** Deletes a component. Not allowed for viewers. */
export async function deleteComponentAction(workspaceId: string, componentId: string): Promise<ActionResult<DeletedComponent>> {
	return await componentsForRequest.delete(workspaceId, componentId);
}
