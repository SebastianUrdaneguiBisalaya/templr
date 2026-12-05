/**
 * The brand a stored template renders with: that of its brand kit, else of
 * the workspace's default (`@templr/brand-kits`).
 *
 * @module
 */

import { readTemplateBrand } from '@templr/brand-kits';
import { db } from '@templr/database';
import { templates } from '@templr/database/schema';
import type { TemplateBrand } from '@templr/render/brand';
import { and, eq } from 'drizzle-orm';
import { attempt, failure, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';

/**
 * The brand of the brand kit a template uses ({@link readTemplateBrand}).
 *
 * @param workspaceId - The authorized workspace of the template.
 * @param brandKitId - The brand kit of the template, or `null` for the default.
 */
export async function brandOf(workspaceId: string, brandKitId: string | null): Promise<TemplatesResult<TemplateBrand>> {
	const brand = await readTemplateBrand(workspaceId, brandKitId);
	if (brand.ok) return brand;
	const code = brand.error.code === 'database_error' ? 'database_error' : 'render_failed';
	return failure(new TemplatesError(code, 'Could not read the brand kit of the template.', { cause: brand.error, issues: brand.error.issues }));
}

/**
 * The brand of the brand kit of a stored template, e.g. for its published
 * versions, which render with the template's current brand kit.
 *
 * @param workspaceId - The authorized workspace of the template.
 * @param templateId - The template, already found.
 */
export async function brandOfTemplate(workspaceId: string, templateId: string): Promise<TemplatesResult<TemplateBrand>> {
	const rows = await attempt('Could not read the template.', () =>
		db
			.select({ brandKitId: templates.brandKitId })
			.from(templates)
			.where(and(eq(templates.workspaceId, workspaceId), eq(templates.id, templateId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	return await brandOf(workspaceId, rows.data[0]?.brandKitId ?? null);
}
