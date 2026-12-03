/**
 * Types and validation of published template versions. Pure, so it can be
 * tested without a database.
 *
 * @module
 */

import { cursorQuerySchema } from '@templr/database/pagination';
import type { templateVersions } from '@templr/database/schema';
import { type TemplateDocument, templateDocumentSchema } from '@templr/render/document';
import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import type { TemplatesResult } from '../types';

/** The cursor of a version list: the version number of the last row. */
export const versionCursorSchema = z.object({ version: z.number().int().positive() });

/** A version number from the request, e.g. the `3` of `/versions/3`. */
export const templateVersionNumberSchema = z.coerce.number().int().positive();

/** The `cursor` and `limit` search params of a version list, newest version first. */
export const templateVersionListQuerySchema = cursorQuerySchema(versionCursorSchema);

/** The parsed `cursor` and `limit` of a version list. */
export type TemplateVersionListQuery = z.output<typeof templateVersionListQuerySchema>;

/** A published version without its document, as listed. */
export interface TemplateVersionSummary {
	/** The version id. */
	readonly id: string;
	/** The template name when it was published. */
	readonly name: string;
	readonly publishedAt: Date;
	readonly templateId: string;
	/** The version number, from 1. */
	readonly version: number;
	readonly workspaceId: string;
}

/** A published version with its validated document. */
export interface TemplateVersion extends TemplateVersionSummary {
	readonly document: TemplateDocument;
}

/** A `template_versions` row as read from the database; `document` is untyped JSON. */
export type TemplateVersionRow = typeof templateVersions.$inferSelect;

/**
 * Validates a stored version, so a corrupted document never leaves the package.
 *
 * @param row - The row as read from the database.
 * @returns The version, or `invalid_document` when the stored document does not match the schema.
 */
export function toTemplateVersion(row: TemplateVersionRow): TemplatesResult<TemplateVersion> {
	const document = templateDocumentSchema.safeParse(row.document);
	if (!document.success) return failure(fromZodError('invalid_document', 'The stored version document is invalid.', document.error));
	return success({ ...row, document: document.data });
}

/**
 * The number of the next version of a template.
 *
 * @param latest - The latest published version number, or `null` when the template was never published.
 */
export function nextVersionNumber(latest: number | null): number {
	return (latest ?? 0) + 1;
}
