/**
 * Reads a platform template by key and renders it with the values of one
 * recipient. Storage is injected, so the service is tested without a database.
 *
 * @module
 */

import type { platformTemplates } from '@templr/database/schema';
import { type RenderError, renderTemplate, TEMPLATE_VARIABLE_TEXT_PATTERN, templateDocumentSchema } from '@templr/render';
import { failure, PlatformTemplatesError, type PlatformTemplatesResult, success } from '../errors';
import type { PlatformTemplateKey, PlatformTemplateValues } from './catalog';

/** The stored fields of a platform template the service needs. */
export type PlatformTemplateRow = Pick<typeof platformTemplates.$inferSelect, 'document' | 'subject'>;

/** Where platform templates are stored. */
export interface PlatformTemplateRepository {
	/** The template stored for the key, if any. */
	readonly findByKey: (key: PlatformTemplateKey) => Promise<PlatformTemplateRow | undefined>;
}

/** A platform email ready to send. */
export interface PlatformEmail {
	readonly html: string;
	readonly subject: string;
	readonly text: string;
}

/** Renders platform templates. */
export interface PlatformTemplates {
	/**
	 * Renders the template of a key with the values of one recipient.
	 *
	 * @param key - The template, e.g. `auth.welcome`.
	 * @param values - One text per variable of the template.
	 * @returns The subject, HTML and text, `not_found` when no template is stored for the key, `invalid_template`, `invalid_input`, `render_failed` or `database_error`.
	 */
	readonly render: <K extends PlatformTemplateKey>(key: K, values: PlatformTemplateValues<K>) => Promise<PlatformTemplatesResult<PlatformEmail>>;
}

/**
 * Creates the platform templates service.
 *
 * @example
 * ```ts
 * const service = createPlatformTemplates(repository);
 * const email = await service.render('auth.welcome', { name: 'Jane' });
 * if (email.ok) await mailer.send({ to, ...email.data });
 * ```
 *
 * @param repository - Where the templates are stored.
 */
export function createPlatformTemplates(repository: PlatformTemplateRepository): PlatformTemplates {
	return {
		async render(key, values) {
			let row: PlatformTemplateRow | undefined;
			try {
				row = await repository.findByKey(key);
			} catch (thrown) {
				return failure(new PlatformTemplatesError('database_error', 'Could not read the platform template.', { cause: thrown instanceof Error ? thrown : undefined }));
			}
			if (!row) return failure(new PlatformTemplatesError('not_found', `No platform template is stored for ${key}.`));

			const document = templateDocumentSchema.safeParse(row.document);
			if (!document.success) {
				return failure(new PlatformTemplatesError('invalid_template', `The platform template ${key} is not a valid template document.`, { cause: document.error }));
			}

			const rendered = await renderTemplate({ document: document.data, values });
			if (!rendered.ok) return failure(fromRenderError(key, rendered.error));
			return success({ html: rendered.data.html, subject: fillSubject(row.subject, values), text: rendered.data.text });
		},
	};
}

/**
 * Replaces the `{{variable}}` placeholders of a subject with their values;
 * placeholders without a value become empty.
 *
 * @param subject - The stored subject.
 * @param values - The values by variable.
 */
export function fillSubject(subject: string, values: Readonly<Record<string, string>>): string {
	return subject.replace(TEMPLATE_VARIABLE_TEXT_PATTERN, (_placeholder, variable: string) => values[variable] ?? '').trim();
}

function fromRenderError(key: PlatformTemplateKey, error: RenderError): PlatformTemplatesError {
	const code = error.code === 'invalid_document' ? 'invalid_template' : error.code;
	return new PlatformTemplatesError(code, `The platform template ${key} could not be rendered: ${error.message}`, { cause: error, issues: error.issues });
}
