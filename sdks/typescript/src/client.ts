/**
 * The Templr client.
 *
 * @module
 */

import { AssetFolders } from './resources/asset-folders.js';
import { Assets } from './resources/assets.js';
import { AuditEvents } from './resources/audit-events.js';
import { Payments } from './resources/payments.js';
import { Templates } from './resources/templates.js';
import { type OpenApiDocument, openApiDocumentSchema } from './schemas.js';
import { DEFAULT_TIMEOUT_MS, type Fetch, Transport } from './transport.js';

/** Options of {@link Templr}. */
export interface TemplrOptions {
	/** A workspace API key. Keep it secret: never ship it to a browser or mobile app. */
	readonly apiKey: string;
	/** The URL of your Templr instance, e.g. `https://templr.example.com`. */
	readonly baseUrl: string;
	/** The `fetch` implementation to send requests with; defaults to the global `fetch`. */
	readonly fetch?: Fetch;
	/** Milliseconds to wait for each request (default: 30 000). */
	readonly timeoutMs?: number;
}

/**
 * Client of the Templr REST API v1. Every request is scoped to the workspace
 * of the API key.
 *
 * @example
 * ```ts
 * import { Templr } from '@templr/sdk';
 *
 * const templr = new Templr({ apiKey: process.env.TEMPLR_API_KEY ?? '', baseUrl: 'https://templr.example.com' });
 * const email = await templr.templates.render(templateId, { values: { name: 'Ada' } });
 * ```
 */
export class Templr {
	/** List, get and render templates. */
	readonly templates: Templates;
	/** Upload, list, search, organize and delete images. */
	readonly assets: Assets;
	/** Folders of images. */
	readonly assetFolders: AssetFolders;
	/** Read the audit log; requires a key with the `audit` grant. */
	readonly auditEvents: AuditEvents;
	/** Read the payments of the workspace owner's subscription; requires a key with the `billing` grant. */
	readonly payments: Payments;
	readonly #transport: Transport;

	/**
	 * Creates a client.
	 *
	 * @throws TypeError when `apiKey` is empty or `baseUrl` is not an http(s) URL.
	 */
	constructor(options: TemplrOptions) {
		this.#transport = new Transport({
			apiKey: options.apiKey,
			baseUrl: options.baseUrl,
			fetch: options.fetch ?? ((input, init) => globalThis.fetch(input, init)),
			timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
		});
		this.templates = new Templates(this.#transport);
		this.assets = new Assets(this.#transport);
		this.assetFolders = new AssetFolders(this.#transport);
		this.auditEvents = new AuditEvents(this.#transport);
		this.payments = new Payments(this.#transport);
	}

	/** Gets the OpenAPI 3.1 document of the API served by this instance. */
	getOpenApiDocument(): Promise<OpenApiDocument> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/openapi.json' }, openApiDocumentSchema);
	}
}
