/**
 * The input of a variable change: a new key, a new fallback or both.
 *
 * @module
 */

import { templateVariableKeySchema } from '@templr/render/variables';
import { z } from 'zod';

/**
 * A change to a variable of a template: `key` renames it, `fallback` sets what
 * renders without a value (`null` for nothing). At least one is required.
 */
export const templateVariableChangeSchema = z
	.strictObject({
		fallback: z.string().nullable().optional(),
		key: templateVariableKeySchema.optional(),
	})
	.refine(change => change.key !== undefined || change.fallback !== undefined, { error: 'Send a new key, a new fallback or both.' });

/** A change to a variable; see {@link templateVariableChangeSchema}. */
export type TemplateVariableChange = z.input<typeof templateVariableChangeSchema>;
