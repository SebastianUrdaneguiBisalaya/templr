'use server';

/**
 * Server Actions for brand kits, called from Client Components (forms and
 * buttons). Each one reads the user from the session, lets
 * `@templr/brand-kits` check the role and the workspace, and returns an
 * {@link ActionResult}. Writes refresh the current page on success.
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type { BrandKit, CreateBrandKitInput, DeletedBrandKit, UpdateBrandKitInput } from '@templr/brand-kits';
import { brandKitsForRequest } from './server';

/** Creates a brand kit in the workspace; the first one becomes the default. Not allowed for viewers. */
export async function createBrandKitAction(workspaceId: string, input: CreateBrandKitInput): Promise<ActionResult<BrandKit>> {
	return await brandKitsForRequest.create(workspaceId, input);
}

/** Renames a brand kit, saves its settings, or both. Not allowed for viewers. */
export async function updateBrandKitAction(workspaceId: string, brandKitId: string, input: UpdateBrandKitInput): Promise<ActionResult<BrandKit>> {
	return await brandKitsForRequest.update(workspaceId, brandKitId, input);
}

/** Makes a brand kit the workspace's default. Not allowed for viewers. */
export async function setDefaultBrandKitAction(workspaceId: string, brandKitId: string): Promise<ActionResult<BrandKit>> {
	return await brandKitsForRequest.setDefault(workspaceId, brandKitId);
}

/** Deletes a brand kit. Not allowed for viewers. */
export async function deleteBrandKitAction(workspaceId: string, brandKitId: string): Promise<ActionResult<DeletedBrandKit>> {
	return await brandKitsForRequest.delete(workspaceId, brandKitId);
}
