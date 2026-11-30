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

import type { AuthError } from '@templr/auth';
import type * as templatesPackage from '@templr/templates';
import type { CreateTemplateInput, UpdateTemplateInput } from '@templr/templates';
import { templateListQuerySchema, templateValuesSchema, templateVersionListQuerySchema } from '@templr/templates/schemas';
import { z } from 'zod';
import { type ActionResult, invalidInput, toActionError, toActionResult } from '../actions/result';

/** The `@templr/templates` functions the operations use. */
export type TemplatesApi = Pick<
	typeof templatesPackage,
	'createTemplate' | 'deleteTemplate' | 'getTemplate' | 'listTemplates' | 'listTemplateVersions' | 'publishTemplate' | 'renderWorkspaceTemplate' | 'updateTemplate'
>;

/** A result returned by a package. */
type PackageResult<T> = { readonly data: T; readonly ok: true } | { readonly error: AuthError | templatesPackage.TemplatesError; readonly ok: false };

/** What the operations depend on. */
export interface TemplateOperationsDeps {
	/** The signed-in user's id, read from the Better Auth session. */
	readonly currentUserId: () => Promise<{ readonly data: string; readonly ok: true } | { readonly error: AuthError; readonly ok: false }>;
	/** Re-renders the current page after a write (`refresh` from `next/cache`). */
	readonly refresh: () => void;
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
const versionsArgs = templateArgs.extend({ query: templateVersionListQuerySchema.prefault({}) });

/** `cursor` and `limit` of a list, both optional. */
export type ListQueryInput = z.input<typeof templateListQuerySchema>;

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
	const { templates } = deps;

	/** Validates `args`, then runs `operation` for the signed-in user. */
	async function run<S extends z.ZodType, T>(schema: S, args: z.input<S>, operation: (userId: string, parsed: z.output<S>) => Promise<PackageResult<T>>): Promise<ActionResult<T>> {
		const parsed = schema.safeParse(args);
		if (!parsed.success) return invalidInput(parsed.error);
		const user = await deps.currentUserId();
		if (!user.ok) return { error: toActionError(user.error), ok: false };
		return toActionResult(await operation(user.data, parsed.data));
	}

	/** Like {@link run}, refreshing the page when the write succeeds. */
	async function write<S extends z.ZodType, T>(schema: S, args: z.input<S>, operation: (userId: string, parsed: z.output<S>) => Promise<PackageResult<T>>): Promise<ActionResult<T>> {
		const result = await run(schema, args, operation);
		if (result.ok) deps.refresh();
		return result;
	}

	return {
		/** Creates a template. Requires `template:create`. */
		create: (workspaceId: string, input: CreateTemplateInput) => write(workspaceArgs, { workspaceId }, (userId, args) => templates.createTemplate(userId, args.workspaceId, input)),

		/** Deletes a template. Requires `template:delete`. */
		delete: (workspaceId: string, templateId: string) => write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.deleteTemplate(userId, args.workspaceId, args.templateId)),

		/** Reads a template with its draft document. Requires `template:read`. */
		get: (workspaceId: string, templateId: string) => run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.getTemplate(userId, args.workspaceId, args.templateId)),

		/** Lists the workspace's templates, most recently updated first. Requires `template:read`. */
		list: (workspaceId: string, query?: ListQueryInput) => run(listArgs, { query, workspaceId }, (userId, args) => templates.listTemplates(userId, args.workspaceId, args.query)),

		/** Lists the published versions of a template, newest first. Requires `template:read`. */
		listVersions: (workspaceId: string, templateId: string, query?: VersionListQueryInput) =>
			run(versionsArgs, { query, templateId, workspaceId }, (userId, args) => templates.listTemplateVersions(userId, args.workspaceId, args.templateId, args.query)),

		/** Renders the draft with placeholder values, for the editor preview. Requires `template:read`. */
		preview: (workspaceId: string, templateId: string, values?: PreviewValues) =>
			run(templateArgs, { templateId, workspaceId }, (userId, args) => templates.renderWorkspaceTemplate(userId, args.workspaceId, args.templateId, values)),

		/** Publishes the draft as a new version. Requires `template:update`. */
		publish: (workspaceId: string, templateId: string) => write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.publishTemplate(userId, args.workspaceId, args.templateId)),

		/** Updates the name, the draft document or both. Requires `template:update`. */
		update: (workspaceId: string, templateId: string, input: UpdateTemplateInput) =>
			write(templateArgs, { templateId, workspaceId }, (userId, args) => templates.updateTemplate(userId, args.workspaceId, args.templateId, input)),
	};
}

/** The template operations. */
export type TemplateOperations = ReturnType<typeof templateOperations>;
