/**
 * `@templr/platform-templates`: the emails Templr sends on its own behalf
 * (sign-in codes, invitations, receipts…). Each one is a template designed
 * with Templr and stored in the `platform_templates` table by key; only its
 * variables change between recipients. The callers send the rendered email
 * through `@templr/mailing` and decide what to do when no template is
 * stored. Every error is returned as a {@link PlatformTemplatesResult};
 * nothing is thrown.
 *
 * @example
 * ```ts
 * import { platformTemplates } from '@templr/platform-templates';
 *
 * const email = await platformTemplates.render('auth.welcome', { name: 'Jane' });
 * if (!email.ok) return console.error(email.error.code); // 'not_found' when no template is stored
 * await mailer.send({ to: 'jane@example.com', ...email.data });
 * ```
 *
 * @packageDocumentation
 */

import { databasePlatformTemplateRepository } from './templates/repository';
import { createPlatformTemplates, type PlatformTemplates } from './templates/service';

export {
	PlatformTemplatesError,
	type PlatformTemplatesErrorCode,
	type PlatformTemplatesErrorOptions,
	type PlatformTemplatesFailure,
	type PlatformTemplatesResult,
	type PlatformTemplatesSuccess,
} from './errors';
export { PLATFORM_TEMPLATES, type PlatformTemplateCategory, type PlatformTemplateDefinition, type PlatformTemplateKey, type PlatformTemplateValues } from './templates/catalog';
export { createPlatformTemplates, fillSubject, type PlatformEmail, type PlatformTemplateRepository, type PlatformTemplateRow, type PlatformTemplates } from './templates/service';

/** The platform templates of the app's database. */
export const platformTemplates: PlatformTemplates = createPlatformTemplates(databasePlatformTemplateRepository);
