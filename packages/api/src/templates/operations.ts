/**
 * Template operations of the web app, shared by Server Actions (writes and
 * the draft preview) and Server Components (reads). The user always comes
 * from the session; the role and the workspace are checked by
 * `@templr/templates`. Successful writes refresh the current page, so the
 * Server Components that read templates render the change.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type { QuotaService } from '@templr/billing';
import type * as templatesPackage from '@templr/templates';
import type { CreateTemplateInput, ImportTemplateInput, UpdateTemplateInput } from '@templr/templates';
import { templateBrowseQuerySchema, templateListQuerySchema, templateValuesSchema, templateVersionListQuerySchema } from '@templr/templates/schemas';
import { z } from 'zod';
import { withinQuota } from '../actions/quota';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/templates` functions the operations use. */
export type TemplatesApi = Pick<
	typeof templatesPackage,
	| 'browseTemplates'
	| 'createTemplate'
	| 'deleteTemplate'
	| 'getTemplate'
	| 'getTemplateVersion'
	| 'importTemplate'
	| 'listTemplates'
	| 'listTemplateVersions'
	| 'listWorkspaceTemplateVariables'
	| 'publishTemplate'
	| 'renderWorkspaceTemplate'
	| 'renderWorkspaceTemplateVersion'
	| 'updateTemplate'
>;

/** What the operations depend on. */
export interface TemplateOperationsDeps extends SessionDeps {
	/** The quotas of the instance; `null` without billing (nothing is limited). */
	readonly quotas: Pick<QuotaService, 'checkTemplate'> | null;
	/** The templates package. */
	readonly templates: TemplatesApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here. Ids
 * are checked by the package (malformed or inaccessible ids return
 * `not_found`), and so are template names, documents and values.
 */
const workspaceArgs = z.object({ workspaceId: z.string() });
const templateArgs = workspaceArgs.extend({ templateId: z.string() });
const listArgs = workspaceArgs.extend({ query: templateListQuerySchema.prefault({}) });
const browseArgs = workspaceArgs.extend({ query: templateBrowseQuerySchema.prefault({}) });
const versionsArgs = templateArgs.extend({ query: templateVersionListQuerySchema.prefault({}) });

/** `cursor` and `limit` of a list, both optional. */
export type ListQueryInput = z.input<typeof templateListQuerySchema>;

/** `cursor`, `limit` and the search text `q` of the web app's template list, all optional. */
export type BrowseQueryInput = z.input<typeof templateBrowseQuerySchema>;

/** `cursor` and `limit` of a version list, both optional. */
export type VersionListQueryInput = z.input<typeof templateVersionListQuerySchema>;

/** Placeholder values of a preview, by key. */
export type PreviewValues = z.input<typeof templateValuesSchema>;

/**
 * Creates the template operations.
 *
 * @param deps - The session reader, the page refresh and the templates package.
 */
export function templateOperations(deps: TemplateOperationsDeps) {
	const { quotas, templates } = deps;

	const { read: run, write } = sessionRunners(deps);

	/** The templates quota of the workspace, checked before creating one. */
	const templateQuota = (userId: string, workspaceId: string) => (quotas ? () => quotas.checkTemplate(workspaceId, { userId }) : null);

	return {
		/** Creates a template, within the templates quota of the workspace owner's plan. Requires `template:create`. */
		create: (workspaceId: string, input: CreateTemplateInput) =>
			write(workspaceArgs, { workspaceId }, (userId, args) => withinQuota(templateQuota(userId, args.workspaceId), () => templates.createTemplate(userId, args.workspaceId, input))),

		/** Creates a template from an HTML email converted into editable blocks, with a report of what was simplified, within the templates quota. Requires `template:create`. */
		import: (workspaceId: string, input: ImportTemplateInput) =>
			write(workspaceArgs, { workspaceId }, (userId, args) => withinQuota(templateQuota(userId, args.workspaceId), () => templates.importTemplate(userId, args.workspaceId, input))),

		/** Deletes a template. Requires `template:delete`. */
		delete: (workspaceId: string, templateId: string) => write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.deleteTemplate(userId, args.workspaceId, args.templateId)),

		/** Reads a template with its draft document. Requires `template:read`. */
		get: (workspaceId: string, templateId: string) => run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.getTemplate(userId, args.workspaceId, args.templateId)),

		/** Lists the workspace's templates with their publication status, searchable by name, for the web app. Requires `template:read`. */
		browse: (workspaceId: string, query?: BrowseQueryInput) => run(browseArgs, { query, workspaceId }, (userId, args) => templates.browseTemplates(userId, args.workspaceId, args.query)),

		/** Lists the workspace's templates, most recently updated first. Requires `template:read`. */
		list: (workspaceId: string, query?: ListQueryInput) => run(listArgs, { query, workspaceId }, (userId, args) => templates.listTemplates(userId, args.workspaceId, args.query)),

		/** Reads one published version of a template with its document. Requires `template:read`. */
		getVersion: (workspaceId: string, templateId: string, version: number | string) =>
			run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.getTemplateVersion(userId, args.workspaceId, args.templateId, version)),

		/** Lists the published versions of a template, newest first. Requires `template:read`. */
		listVersions: (workspaceId: string, templateId: string, query?: VersionListQueryInput) =>
			run(versionsArgs, { query, templateId, workspaceId }, (userId, args) => templates.listTemplateVersions(userId, args.workspaceId, args.templateId, args.query)),

		/** Lists the variables of the draft, those inside its components included, for the editor preview. Requires `template:read`. */
		variables: (workspaceId: string, templateId: string) =>
			run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.listWorkspaceTemplateVariables(userId, args.workspaceId, args.templateId)),

		/** Renders the draft with placeholder values, for the editor preview. Requires `template:read`. */
		preview: (workspaceId: string, templateId: string, values?: PreviewValues) =>
			run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.renderWorkspaceTemplate(userId, args.workspaceId, args.templateId, values)),

		/** Renders one published version with placeholder values, for the version preview. Requires `template:read`. */
		previewVersion: (workspaceId: string, templateId: string, version: number | string, values?: PreviewValues) =>
			run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.renderWorkspaceTemplateVersion(userId, args.workspaceId, args.templateId, version, values)),

		/** Publishes the draft as a new version. Requires `template:update`. */
		publish: (workspaceId: string, templateId: string) => write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.publishTemplate(userId, args.workspaceId, args.templateId)),

		/** Updates the name, the draft document, the brand kit or several of them. Requires `template:update`. */
		update: (workspaceId: string, templateId: string, input: UpdateTemplateInput) =>
			write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.updateTemplate(userId, args.workspaceId, args.templateId, input)),
	};
}

/** The template operations. */
export type TemplateOperations = ReturnType<typeof templateOperations>;
