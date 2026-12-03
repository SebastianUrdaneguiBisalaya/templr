/**
 * The `templates` resource: list, get and render templates, and manage their variables.
 *
 * @module
 */

import {
	type Page,
	pageSchema,
	type RenderedTemplate,
	renderedTemplateSchema,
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

const versionPage = pageSchema(templateVersionSummarySchema);
const draftPage = pageSchema(templateSummarySchema);

/**
 * Templates of the workspace. Requires a `read` or `write` API key.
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
