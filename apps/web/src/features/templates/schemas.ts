/**
 * Zod schemas of the template forms and list, built with the `t` function so
 * the validation messages shown under the fields are translated.
 *
 * @module
 */

import type { Translator } from '@templr/i18n';
import { MAX_TEMPLATE_NAME_LENGTH, TEMPLATE_VARIABLE_KEY_PATTERN } from '@templr/templates/schemas';
import { z } from 'zod';

/** Create a template: its name. */
export function createTemplateSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('templates.form.nameRequired') })
			.max(MAX_TEMPLATE_NAME_LENGTH, { error: t('templates.form.nameTooLong', { max: MAX_TEMPLATE_NAME_LENGTH }) }),
	});
}

/** Values of the create template form. */
export type CreateTemplateValues = z.infer<ReturnType<typeof createTemplateSchema>>;

/** Create a variable: its key, following {@link TEMPLATE_VARIABLE_KEY_PATTERN}. */
export function createVariableSchema(t: Translator) {
	return z.object({
		key: z
			.string()
			.trim()
			.min(1, { error: t('templates.editor.variables.keyRequired') })
			.regex(TEMPLATE_VARIABLE_KEY_PATTERN, { error: t('templates.editor.variables.keyInvalid') }),
	});
}

/** Values of the create variable form. */
export type CreateVariableValues = z.infer<ReturnType<typeof createVariableSchema>>;

/** A search param value as Next.js passes it to a page. */
type SearchParam = string | readonly string[] | undefined;

/**
 * A single text search param, or `undefined` when missing, repeated or empty.
 *
 * @param value - The search param.
 */
export function readTextParam(value: SearchParam): string | undefined {
	const parsed = z.string().trim().min(1).safeParse(value);
	return parsed.success ? parsed.data : undefined;
}
