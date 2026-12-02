/**
 * Zod schemas of the component forms, built with the `t` function so the
 * validation messages shown under the fields are translated.
 *
 * @module
 */

import { MAX_COMPONENT_NAME_LENGTH } from '@templr/components/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Create or rename a component: its name. */
export function componentNameFormSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('components.form.nameRequired') })
			.max(MAX_COMPONENT_NAME_LENGTH, { error: t('components.form.nameTooLong', { max: MAX_COMPONENT_NAME_LENGTH }) }),
	});
}

/** Values of the create and rename component forms. */
export type ComponentNameValues = z.infer<ReturnType<typeof componentNameFormSchema>>;
