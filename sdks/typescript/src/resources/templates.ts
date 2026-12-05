/**
 * The `templates` resource: create, update, list, get and render templates, and manage their variables.
 *
 * @module
 */

import {
	type JsonValue,
	type Page,
	pageSchema,
	type RenderedTemplate,
	renderedTemplateSchema,
	type SavedTemplate,
	savedTemplateSchema,
	type Template,
	type TemplateSummary,
	type TemplateVariable,
	type TemplateVersion,
	type TemplateVersionSummary,
	templateSchema,
	templateSummarySchema,
	templateVariableListSchema,
	templateVariableSchema,
	templateVersionSchema,
	templateVersionSummarySchema,
} from '../schemas.js';
import { pathId, type Transport } from '../transport.js';

/** Options of the list methods. */
export interface ListOptions {
	/** The `nextCursor` of the previous page; omit it for the first page. */
	readonly cursor?: string;
	/** Items per page, from 1 to 100 (the API defaults to 20). */
	readonly limit?: number;
}

/** The order of the template lists: newest first (`desc`, the default) or oldest first (`asc`). */
export type SortOrder = 'desc' | 'asc';

/** Options of {@link Templates.list} and {@link Templates.listDrafts}. */
export interface ListTemplatesOptions extends ListOptions {
	/** `asc` lists the oldest first; keep the same order when passing `cursor`. The API defaults to `desc`. */
	readonly order?: SortOrder;
}

/** Options of {@link Templates.render}. */
export interface RenderOptions {
	/** Render the draft instead of the latest published version. */
	readonly draft?: boolean;
	/** Values for the placeholders, by key; missing keys use the placeholder's fallback. */
	readonly values?: Readonly<Record<string, string>>;
}

/** Options of {@link Templates.listVariables}. */
export interface ListVariablesOptions {
	/** List the variables of the draft instead of the latest published version. */
	readonly draft?: boolean;
}

/** A change to a variable of the draft; give `key`, `fallback` or both. */
export interface UpdateVariableOptions {
	/** What renders without a value; `null` for nothing. Omit it to keep the current one. */
	readonly fallback?: string | null;
	/** The new key: letters, digits and `_`, starting with a letter or `_`. */
	readonly key?: string;
}

/** A new template. */
export interface CreateTemplateOptions {
	/** The brand kit the template renders with, from the same workspace; omit it or pass `null` for the workspace default. */
	readonly brandKitId?: string | null;
	/**
	 * The document: TipTap JSON with a `doc` root that matches the
	 * `TemplateDocumentModel` schema of the OpenAPI document. The API checks it
	 * and answers 422 with every problem when it does not.
	 */
	readonly document: JsonValue;
	/** The name, from 1 to 200 characters. */
	readonly name: string;
}

/** A change to the draft of a template; give at least one field. */
export interface UpdateTemplateOptions {
	/** The brand kit the template renders with, from the same workspace; `null` for the workspace default. Omit it to keep the current one. */
	readonly brandKitId?: string | null;
	/** The new document, like {@link CreateTemplateOptions.document}. Omit it to keep the current one. */
	readonly document?: JsonValue;
	/** The new name. Omit it to keep the current one. */
	readonly name?: string;
}

const versionPage = pageSchema(templateVersionSummarySchema);
const draftPage = pageSchema(templateSummarySchema);

/**
 * Templates of the workspace. Reads require a `read` or `write` API key;
 * {@link Templates.create}, {@link Templates.update} and
 * {@link Templates.updateVariable} require a `write` key.
 *
 * By default the API serves the latest **published** version of each template;
 * the `*Draft*` methods and `draft: true` serve the draft editors work on.
 */
export class Templates {
	readonly #transport: Transport;

	/** @internal */
	constructor(transport: Transport) {
		this.#transport = transport;
	}

	/**
	 * Creates a template as a draft: nothing is published until someone
	 * publishes it in the editor. Returns it with `editorUrl`, the link that
	 * opens it in the editor. Requires a `write` API key.
	 *
	 * @throws BadRequestError when the name is invalid or the brand kit is not in the workspace.
	 * @throws UnprocessableEntityError when the document does not match the document model; `issues` lists every problem.
	 * @throws APIError with status 402 (`quota_exceeded`) on Templr Cloud when the plan allows no more templates.
	 */
	create(template: CreateTemplateOptions): Promise<SavedTemplate> {
		return this.#transport.send(
			{
				body: { ...(template.brandKitId === undefined ? {} : { brandKitId: template.brandKitId }), document: template.document, name: template.name },
				method: 'POST',
				path: '/api/v1/templates',
			},
			savedTemplateSchema
		);
	}

	/**
	 * Changes the name, the document, the brand kit or several of them in the
	 * draft of a template, like an autosave of the editor: published versions
	 * are not changed. Returns it with `editorUrl`. Requires a `write` API key.
	 *
	 * @throws BadRequestError when no field is given, the name is invalid or the brand kit is not in the workspace.
	 * @throws NotFoundError when the template does not exist.
	 * @throws UnprocessableEntityError when the document does not match the document model; `issues` lists every problem.
	 */
	update(templateId: string, change: UpdateTemplateOptions): Promise<SavedTemplate> {
		return this.#transport.send(
			{
				body: {
					...(change.brandKitId === undefined ? {} : { brandKitId: change.brandKitId }),
					...(change.document === undefined ? {} : { document: change.document }),
					...(change.name === undefined ? {} : { name: change.name }),
				},
				method: 'PATCH',
				path: `/api/v1/templates/${pathId(templateId)}`,
			},
			savedTemplateSchema
		);
	}

	/** Lists the published templates, each with its latest version, most recently published first (oldest first with `order: 'asc'`). */
	list(options: ListTemplatesOptions = {}): Promise<Page<TemplateVersionSummary>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/templates', query: { cursor: options.cursor, limit: options.limit, order: options.order } }, versionPage);
	}

	/** Lists every template with its draft, most recently updated first (oldest first with `order: 'asc'`). */
	listDrafts(options: ListTemplatesOptions = {}): Promise<Page<TemplateSummary>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/templates', query: { cursor: options.cursor, draft: 'true', limit: options.limit, order: options.order } }, draftPage);
	}

	/**
	 * Gets the latest published version of a template, with its document.
	 *
	 * @throws NotFoundError when the template does not exist or was never published.
	 */
	get(templateId: string): Promise<TemplateVersion> {
		return this.#transport.send({ method: 'GET', path: `/api/v1/templates/${pathId(templateId)}` }, templateVersionSchema);
	}

	/**
	 * Gets the draft of a template, with its document.
	 *
	 * @throws NotFoundError when the template does not exist.
	 */
	getDraft(templateId: string): Promise<Template> {
		return this.#transport.send({ method: 'GET', path: `/api/v1/templates/${pathId(templateId)}`, query: { draft: 'true' } }, templateSchema);
	}

	/**
	 * Renders a template to email HTML and plain text.
	 *
	 * @throws NotFoundError when the template does not exist, or was never published and `draft` is not set.
	 */
	render(templateId: string, options: RenderOptions = {}): Promise<RenderedTemplate> {
		return this.#transport.send(
			{
				body: options.values ? { values: options.values } : {},
				method: 'POST',
				path: `/api/v1/templates/${pathId(templateId)}/render`,
				query: { draft: options.draft ? 'true' : undefined },
			},
			renderedTemplateSchema
		);
	}

	/**
	 * Lists the variables of a template: the values {@link Templates.render} takes.
	 * Each key appears once, in document order; the list is not paginated.
	 *
	 * @throws NotFoundError when the template does not exist, or was never published and `draft` is not set.
	 */
	async listVariables(templateId: string, options: ListVariablesOptions = {}): Promise<readonly TemplateVariable[]> {
		const list = await this.#transport.send(
			{ method: 'GET', path: `/api/v1/templates/${pathId(templateId)}/variables`, query: { draft: options.draft ? 'true' : undefined } },
			templateVariableListSchema
		);
		return list.items;
	}

	/**
	 * Renames a variable of the draft, changes its fallback or both, at every
	 * occurrence, and returns the variable as it is now. Published versions are
	 * not changed. Requires a `write` API key.
	 *
	 * @throws BadRequestError when neither `key` nor `fallback` is given, or the new key is invalid.
	 * @throws NotFoundError when the template or the variable does not exist.
	 * @throws ConflictError when another variable already has the new key (`conflict`).
	 */
	updateVariable(templateId: string, key: string, change: UpdateVariableOptions): Promise<TemplateVariable> {
		return this.#transport.send(
			{
				body: { ...(change.key === undefined ? {} : { key: change.key }), ...(change.fallback === undefined ? {} : { fallback: change.fallback }) },
				method: 'PATCH',
				path: `/api/v1/templates/${pathId(templateId)}/variables/${pathId(key)}`,
			},
			templateVariableSchema
		);
	}
}
