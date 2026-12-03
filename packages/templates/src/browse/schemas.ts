/**
 * The query and item of the web app's template list, without the database:
 * safe for Client Components (`@templr/templates/schemas`).
 *
 * @module
 */

import { escapeLike, sortablePageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import type { TemplateSummary } from '../manage/schemas';

/** The longest search text. */
export const MAX_TEMPLATE_SEARCH_LENGTH = 100;

/**
 * `cursor`, `limit`, `order` by last update (`desc` by default, or `asc`) and
 * the optional search text `q` (matched against the name, case-insensitive).
 * An empty `q` means no search.
 */
export const templateBrowseQuerySchema = sortablePageQuerySchema.extend({
	q: z
		.string()
		.trim()
		.max(MAX_TEMPLATE_SEARCH_LENGTH)
		.transform(value => (value === '' ? undefined : value))
		.optional(),
});

/** The parsed {@link templateBrowseQuerySchema}. */
export type TemplateBrowseQuery = z.output<typeof templateBrowseQuerySchema>;

/** A template of the list with its publication status. */
export interface TemplateListItem extends TemplateSummary {
	/** The number of the latest published version, or `null` while it is only a draft. */
	readonly latestVersion: number | null;
	/** When the latest version was published, or `null` while it is only a draft. */
	readonly publishedAt: Date | null;
}

/**
 * The `ILIKE` pattern that finds `q` anywhere in a name, with its wildcards escaped.
 *
 * @param q - The search text.
 */
export function namePattern(q: string): string {
	return `%${escapeLike(q)}%`;
}
