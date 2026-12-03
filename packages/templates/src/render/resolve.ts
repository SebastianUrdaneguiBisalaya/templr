/**
 * Loads the components a template document references, from the workspace
 * of the template, and inlines them ({@link inlineComponents}).
 *
 * @module
 */

import { db } from '@templr/database';
import { components } from '@templr/database/schema';
import { inlineComponents, listComponentIds } from '@templr/render/components';
import { type TemplateDocument, templateDocumentSchema } from '@templr/render/document';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, success } from '../errors';
import type { TemplatesResult } from '../types';

const componentIdSchema = z.uuid();

/** Reads rows; the database or a transaction. */
type Reader = Pick<typeof db, 'select'>;

/**
 * Replaces the `component` nodes of a document with the current content of
 * their components. Only components of `workspaceId` are read; missing ones
 * (and stored documents that are not valid) render nothing. Does not check
 * access: callers pass an authorized workspace.
 *
 * @param workspaceId - The authorized workspace of the template.
 * @param document - The template document.
 * @param reader - Where to read components; the database unless inside a transaction.
 * @returns The resolved document, or `database_error`.
 */
export async function resolveComponents(workspaceId: string, document: TemplateDocument, reader: Reader = db): Promise<TemplatesResult<TemplateDocument>> {
	const references = listComponentIds(document);
	if (references.length === 0) return success(document);
	// Anything but a UUID cannot be a component, and would make the query fail.
	const ids = references.filter(id => componentIdSchema.safeParse(id).success);
	if (ids.length === 0) return success(inlineComponents(document, new Map()));

	const rows = await attempt('Could not read the components of the template.', () =>
		reader
			.select({ document: components.document, id: components.id })
			.from(components)
			.where(and(eq(components.workspaceId, workspaceId), inArray(components.id, ids)))
	);
	if (!rows.ok) return rows;

	const found = new Map<string, TemplateDocument>();
	for (const row of rows.data) {
		const parsed = templateDocumentSchema.safeParse(row.document);
		if (parsed.success) found.set(row.id, parsed.data);
	}
	return success(inlineComponents(document, found));
}
