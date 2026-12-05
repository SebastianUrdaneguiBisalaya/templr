/**
 * The brand a template renders with, read without an access check: the
 * callers (`@templr/templates`) have already checked access to the template
 * of the workspace, or authenticated the API key of the workspace.
 *
 * @module
 */

import { db } from '@templr/database';
import { brandKits } from '@templr/database/schema';
import type { TemplateBrand } from '@templr/render/brand';
import { and, eq } from 'drizzle-orm';
import { attempt, type BrandKitsResult, success } from '../errors';
import { DEFAULT_BRAND_KIT_SETTINGS, toBrandKit } from '../manage/schemas';
import { toTemplateBrand } from './tokens';

/** The brand kit with this id in the workspace, or its default when it has none or it was deleted; `null` without either. */
async function findBrandKit(workspaceId: string, brandKitId: string | null) {
	return await attempt('The brand kit could not be read.', async () => {
		if (brandKitId !== null) {
			const [linked] = await db
				.select()
				.from(brandKits)
				.where(and(eq(brandKits.workspaceId, workspaceId), eq(brandKits.id, brandKitId)))
				.limit(1);
			if (linked) return linked;
		}
		const [fallback] = await db
			.select()
			.from(brandKits)
			.where(and(eq(brandKits.workspaceId, workspaceId), eq(brandKits.isDefault, true)))
			.limit(1);
		return fallback ?? null;
	});
}

/**
 * The brand a template of a workspace renders with: that of the brand kit
 * linked to it, else (none linked, or it was deleted) that of the workspace's
 * default, else that of {@link DEFAULT_BRAND_KIT_SETTINGS} for a workspace
 * without brand kits.
 *
 * @param workspaceId - The workspace of the template, already authorized.
 * @param brandKitId - The brand kit linked to the template, or `null`.
 * @returns The brand, `invalid_settings` when the stored settings are invalid, or `database_error`.
 */
export async function readTemplateBrand(workspaceId: string, brandKitId: string | null): Promise<BrandKitsResult<TemplateBrand>> {
	const row = await findBrandKit(workspaceId, brandKitId);
	if (!row.ok) return row;
	if (row.data === null) return success(toTemplateBrand(DEFAULT_BRAND_KIT_SETTINGS));
	const kit = toBrandKit(row.data);
	return kit.ok ? success(toTemplateBrand(kit.data.settings)) : kit;
}

/**
 * Whether a live brand kit with this id belongs to the workspace, e.g. before
 * linking it to a template.
 *
 * @param workspaceId - The workspace, already authorized.
 * @param brandKitId - A brand kit id, already validated as a UUID.
 * @returns `true` or `false`, or `database_error`.
 */
export async function brandKitExists(workspaceId: string, brandKitId: string): Promise<BrandKitsResult<boolean>> {
	return await attempt('The brand kit could not be read.', async () => {
		const [row] = await db
			.select({ id: brandKits.id })
			.from(brandKits)
			.where(and(eq(brandKits.workspaceId, workspaceId), eq(brandKits.id, brandKitId)))
			.limit(1);
		return row !== undefined;
	});
}
