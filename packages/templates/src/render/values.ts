/**
 * The values callers pass for the placeholders (variables) of a template.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import type { TemplatesResult } from '../types';

/** Placeholder values by key: non-empty keys, text values. Missing keys use the placeholder's fallback. */
export const templateValuesSchema = z.record(z.string().min(1), z.string()).readonly();

/** Placeholder values by key. */
export type TemplateValues = z.output<typeof templateValuesSchema>;

/**
 * Validates placeholder values from the caller.
 *
 * @param values - The raw values; `undefined` means none.
 * @returns The values, or `invalid_input` listing every invalid entry.
 */
export function parseTemplateValues(values: z.input<typeof templateValuesSchema> | undefined): TemplatesResult<TemplateValues> {
	const parsed = templateValuesSchema.safeParse(values ?? {});
	return parsed.success ? success(parsed.data) : failure(fromZodError('invalid_input', 'The placeholder values are invalid.', parsed.error));
}
