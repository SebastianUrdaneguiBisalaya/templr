/**
 * The OpenAPI 3.1 document of the REST API v1, generated from the Zod schemas
 * of the contract (`schemas.ts`), the same ones the routes validate with.
 * Served at `/api/v1/openapi.json`; the reference for the SDKs.
 *
 * Every v1 route must be listed in {@link OPERATIONS}; a test fails otherwise.
 *
 * @module
 */

import { API_KEY_HEADER } from '@templr/auth/api-keys/request';
import { TEMPLATE_VARIABLE_KEY_PATTERN, templateAttributeValueSchema, templateDocumentModelSchema } from '@templr/templates/schemas';
import { z } from 'zod';
import { MAX_BODY_BYTES } from '../http/body';
import { API_ERROR_STATUS } from '../http/responses';
import {
	assetListQuery,
	auditEventListQuery,
	COMPONENT_SCHEMAS,
	type ComponentName,
	createTemplateBody,
	createUploadBody,
	importAssetBody,
	paymentListQuery,
	renderBody,
	templateListQuery,
	templateQuery,
	updateAssetBody,
	updateTemplateBody,
	updateVariableBody,
} from './schemas';

/** A JSON Schema as produced by Zod. */
export type JsonSchema = z.core.JSONSchema.BaseSchema;

/** An HTTP method of the API. */
export type HttpMethod = 'delete' | 'get' | 'patch' | 'post';

/** Who may call an operation. */
type Access = 'audit' | 'billing' | 'public' | 'read' | 'write';

/** How an operation is described; turned into an OpenAPI operation. */
export interface OperationSpec {
	readonly access: Access;
	readonly body?: z.ZodType;
	readonly description: string;
	/** HTTP statuses of the errors the operation can return, besides the common ones. */
	readonly errors: readonly number[];
	readonly method: HttpMethod;
	readonly operationId: string;
	/** The OpenAPI path, e.g. `/api/v1/templates/{id}`. */
	readonly path: string;
	readonly query?: z.ZodObject;
	readonly success: { readonly description: string; readonly schema?: ComponentName; readonly status: number };
	readonly summary: string;
	readonly tag: 'Assets' | 'Audit' | 'Billing' | 'Contract' | 'Templates';
}

/** Every operation of the REST API v1. */
export const OPERATIONS: readonly OperationSpec[] = [
	{
		access: 'read',
		description:
			'By default lists the published templates, each with its latest version, most recently published first. With `draft=true`, lists every template with its draft, most recently updated first. `order=asc` lists the oldest first; send the same `order` with the `cursor` of the next page. Documents are not included.',
		errors: [400],
		method: 'get',
		operationId: 'listTemplates',
		path: '/api/v1/templates',
		query: templateListQuery,
		success: { description: 'A page of published versions (`TemplateVersionSummaryPage`), or of drafts with `draft=true` (`TemplateSummaryPage`).', status: 200 },
		summary: 'List templates',
		tag: 'Templates',
	},
	{
		access: 'write',
		body: createTemplateBody,
		description:
			'Creates a template from a name, a document and optionally a brand kit (the workspace default without one), as a draft: nothing is published until someone publishes it in the editor. The document must match `TemplateDocumentModel`; otherwise 422 `invalid_document` lists every issue, each naming the block it is in. Returns the template with `editorUrl`, the link that opens it in the editor. On Templr Cloud, 402 `quota_exceeded` when the plan of the workspace owner allows no more templates. Recorded in the audit log.',
		errors: [400, 402, 413, 422],
		method: 'post',
		operationId: 'createTemplate',
		path: '/api/v1/templates',
		success: { description: 'The new template.', schema: 'SavedTemplate', status: 201 },
		summary: 'Create a template',
		tag: 'Templates',
	},
	{
		access: 'read',
		description: 'Returns the latest published version with its document (404 when never published). With `draft=true`, returns the draft.',
		errors: [400, 404],
		method: 'get',
		operationId: 'getTemplate',
		path: '/api/v1/templates/{id}',
		query: templateQuery,
		success: { description: 'The published version (`TemplateVersion`), or the draft with `draft=true` (`Template`).', status: 200 },
		summary: 'Get a template',
		tag: 'Templates',
	},
	{
		access: 'write',
		body: updateTemplateBody,
		description:
			'Changes the name, the document, the brand kit (`null` for the workspace default) or several of them in the draft, like an autosave of the editor: published versions are not changed. A document must match `TemplateDocumentModel`; otherwise 422 `invalid_document` lists every issue. Returns the template with `editorUrl`. Recorded in the audit log.',
		errors: [400, 404, 413, 422],
		method: 'patch',
		operationId: 'updateTemplate',
		path: '/api/v1/templates/{id}',
		success: { description: 'The updated template.', schema: 'SavedTemplate', status: 200 },
		summary: 'Update a template',
		tag: 'Templates',
	},
	{
		access: 'read',
		body: renderBody,
		description:
			"Renders the latest published version (404 when never published), or the draft with `draft=true`, to email HTML and plain text, with the brand kit of the template (or the workspace default): its tokens style the email and its legal links fill the `brand_*` placeholders, unless values are sent for them. Placeholders without a value use their fallback. On Templr Cloud each successful render counts against the monthly renders of the workspace owner's plan, reset each calendar month (UTC); once they are used up the render answers 402 `quota_exceeded`.",
		errors: [400, 402, 404, 413],
		method: 'post',
		operationId: 'renderTemplate',
		path: '/api/v1/templates/{id}/render',
		query: templateQuery,
		success: { description: 'The rendered email.', schema: 'RenderedTemplate', status: 200 },
		summary: 'Render a template',
		tag: 'Templates',
	},
	{
		access: 'read',
		description:
			'Lists the variables of the latest published version (404 when never published), or of the draft with `draft=true`: the same version the render route renders, so they are the values to send. Each key appears once, in document order; not paginated.',
		errors: [400, 404],
		method: 'get',
		operationId: 'listTemplateVariables',
		path: '/api/v1/templates/{id}/variables',
		query: templateQuery,
		success: { description: 'The variables of the template.', schema: 'TemplateVariableList', status: 200 },
		summary: 'List template variables',
		tag: 'Templates',
	},
	{
		access: 'write',
		body: updateVariableBody,
		description:
			'Renames a variable of the draft, changes its fallback (`null` for nothing) or both, at every occurrence, and returns the variable as it is now. Published versions are not changed. 404 when the template or the variable does not exist; 409 `conflict` when another variable already has the new key. Recorded in the audit log.',
		errors: [400, 404, 409, 413],
		method: 'patch',
		operationId: 'updateTemplateVariable',
		path: '/api/v1/templates/{id}/variables/{key}',
		success: { description: 'The updated variable.', schema: 'TemplateVariable', status: 200 },
		summary: 'Update a template variable',
		tag: 'Templates',
	},
	{
		access: 'audit',
		description:
			"Lists the events of the workspace audit log, newest first: who did what, to which resource, with its details. In the cloud only the events within the audit history of the workspace owner's plan are listed.",
		errors: [400],
		method: 'get',
		operationId: 'listAuditEvents',
		path: '/api/v1/audit-events',
		query: auditEventListQuery,
		success: { description: 'A page of audit events.', schema: 'AuditEventPage', status: 200 },
		summary: 'List audit events',
		tag: 'Audit',
	},
	{
		access: 'billing',
		description:
			"Lists the payments of the workspace owner's subscription, newest first: date, card, status, amount, refunded amount and currency, with the link to the receipt in the app, where the owner can print it as PDF.",
		errors: [400],
		method: 'get',
		operationId: 'listPayments',
		path: '/api/v1/payments',
		query: paymentListQuery,
		success: { description: 'A page of payments.', schema: 'PaymentPage', status: 200 },
		summary: 'List payments',
		tag: 'Billing',
	},
	{
		access: 'read',
		description: 'Lists the folders of the workspace by name, with how many images each holds. Not paginated.',
		errors: [],
		method: 'get',
		operationId: 'listAssetFolders',
		path: '/api/v1/asset-folders',
		success: { description: 'The folders.', schema: 'AssetFolderList', status: 200 },
		summary: 'List image folders',
		tag: 'Assets',
	},
	{
		access: 'read',
		description:
			'Lists the confirmed images of the workspace, newest first, with their public URLs, their size in pixels and a small preview: every image, those of one folder with `folder` (`root` for those outside every folder), and with `search` only those whose file name or description contains the text. 404 when the folder belongs to another workspace.',
		errors: [400, 404, 503],
		method: 'get',
		operationId: 'listAssets',
		path: '/api/v1/assets',
		query: assetListQuery,
		success: { description: 'A page of images.', schema: 'AssetPage', status: 200 },
		summary: 'List images',
		tag: 'Assets',
	},
	{
		access: 'write',
		body: createUploadBody,
		description:
			'Starts an image upload, into a folder with `folderId`. Send `upload.fields`, then the file as the last field, as `multipart/form-data` to `upload.url` before `expiresAt`; the bucket rejects other types and larger files. Then confirm the upload.',
		errors: [400, 402, 404, 413, 502, 503],
		method: 'post',
		operationId: 'createAssetUpload',
		path: '/api/v1/assets',
		success: { description: 'The presigned upload.', schema: 'AssetUpload', status: 201 },
		summary: 'Start an image upload',
		tag: 'Assets',
	},
	{
		access: 'write',
		body: importAssetBody,
		description:
			"Downloads a PNG, JPEG, GIF or WebP image of at most 5 MiB from a public `http` or `https` URL (default ports, at most 3 redirects) and stores it, into a folder with `folderId`, with its size in pixels read from the image and a small preview. URLs that resolve to private, loopback or link-local addresses are refused with 400. On Templr Cloud, 402 `quota_exceeded` when the image does not fit the storage of the workspace owner's plan. Recorded in the audit log.",
		errors: [400, 402, 404, 413, 502, 503],
		method: 'post',
		operationId: 'importAsset',
		path: '/api/v1/assets/import',
		success: { description: 'The stored image.', schema: 'Asset', status: 201 },
		summary: 'Upload an image from a URL',
		tag: 'Assets',
	},
	{
		access: 'write',
		description:
			'Confirms an upload once the file is in the bucket and returns the image with its public URL, its size in pixels read from the file and a small preview. A file that is not the declared image is deleted and answers 400. Confirming twice is harmless.',
		errors: [400, 404, 409, 502, 503],
		method: 'post',
		operationId: 'confirmAssetUpload',
		path: '/api/v1/assets/{id}/confirm',
		success: { description: 'The confirmed image.', schema: 'Asset', status: 200 },
		summary: 'Confirm an image upload',
		tag: 'Assets',
	},
	{
		access: 'write',
		body: updateAssetBody,
		description:
			'Changes the description of an image (its alt text; `null` or an empty text clears it), moves it to a folder (`null` for the root), or both. 404 when the image or the folder belongs to another workspace.',
		errors: [400, 404, 413, 503],
		method: 'patch',
		operationId: 'updateAsset',
		path: '/api/v1/assets/{id}',
		success: { description: 'The updated image.', schema: 'Asset', status: 200 },
		summary: 'Update an image',
		tag: 'Assets',
	},
	{
		access: 'write',
		description: 'Deletes an image and its preview from the bucket. Templates that use it will show a broken image.',
		errors: [404, 502, 503],
		method: 'delete',
		operationId: 'deleteAsset',
		path: '/api/v1/assets/{id}',
		success: { description: 'The deleted image id.', schema: 'Deleted', status: 200 },
		summary: 'Delete an image',
		tag: 'Assets',
	},
	{
		access: 'public',
		description: 'This document.',
		errors: [],
		method: 'get',
		operationId: 'getOpenApiDocument',
		path: '/api/v1/openapi.json',
		success: { description: 'The OpenAPI 3.1 document.', status: 200 },
		summary: 'Get the OpenAPI document',
		tag: 'Contract',
	},
];

/** Responses alternatives for operations whose success body depends on `draft`. */
const SUCCESS_ALTERNATIVES: Readonly<Record<string, readonly ComponentName[]>> = {
	getTemplate: ['TemplateVersion', 'Template'],
	listTemplates: ['TemplateVersionSummaryPage', 'TemplateSummaryPage'],
};

/** Errors every authenticated operation can return. */
const AUTH_ERRORS = [401, 403, 429, 500] as const;

const STATUS_DESCRIPTIONS: Readonly<Record<number, string>> = {
	400: 'Invalid request (`invalid_input`, `validation_error`).',
	401: 'Missing, unknown or expired API key (`unauthorized`).',
	402: 'The plan of the workspace owner does not allow more, or its renders of this month are used up (`quota_exceeded`). Only on Templr Cloud.',
	403: 'The API key scope does not allow this (`forbidden`).',
	404: 'Not found, or it belongs to another workspace (`not_found`).',
	409: 'The file is not in the bucket yet (`upload_missing`), or the change clashes with what exists (`conflict`).',
	413: `The body is over ${MAX_BODY_BYTES} bytes (\`payload_too_large\`).`,
	422: 'The template document does not match `TemplateDocumentModel` (`invalid_document`); `issues` lists every problem.',
	429: 'The API key is over its rate limit (`rate_limited`); see `Retry-After`.',
	500: 'Unexpected error (`internal_error`, `database_error`, `render_failed`).',
	502: 'The bucket failed the request (`storage_error`).',
	503: 'Image uploads are not configured on this instance (`storage_not_configured`).',
};

/** Path parameters are resource ids (UUIDs), except those listed here. */
const UUID_SCHEMA: JsonSchema = { format: 'uuid', type: 'string' };
const PATH_PARAMETER_SCHEMAS: Readonly<Record<string, JsonSchema>> = {
	key: { description: 'The key of a template variable.', pattern: TEMPLATE_VARIABLE_KEY_PATTERN.source, type: 'string' },
};

const ref = (name: ComponentName) => ({ $ref: `#/components/schemas/${name}` });

/** The component of the document model written templates must match; its nodes are `TemplateDocumentModel.<id>`. */
const DOCUMENT_MODEL = 'TemplateDocumentModel';
const DOCUMENT_MODEL_ROOT_ID = 'templateDocument';
const documentModelName = (id: string) => (id === DOCUMENT_MODEL_ROOT_ID ? DOCUMENT_MODEL : `${DOCUMENT_MODEL}.${id}`);

/**
 * Points every `$ref` of a generated schema (changed in place) that names one
 * of its own definitions (`#/$defs/<id>`) at another target: Zod writes local
 * definitions, which OpenAPI would resolve against the whole document.
 */
function retargetRefs(node: object, target: (id: string) => string): void {
	if ('$ref' in node && typeof node.$ref === 'string') {
		const id = /^#\/\$defs\/(.+)$/.exec(node.$ref)?.[1];
		if (id !== undefined) node.$ref = target(id);
	}
	for (const child of Object.values(node)) if (typeof child === 'object' && child !== null) retargetRefs(child, target);
}

/** The document model and each of its nodes, for `components.schemas`, referencing each other there. */
function documentModelSchemas(): Record<string, JsonSchema> {
	const { $defs = {} } = z.toJSONSchema(templateDocumentModelSchema, { io: 'input', unrepresentable: 'any' });
	retargetRefs($defs, id => `#/components/schemas/${documentModelName(id)}`);
	return Object.fromEntries(Object.entries($defs).map(([id, schema]) => [documentModelName(id), schema]));
}

/**
 * Request schemas: what clients send; `readOnly` from `.readonly()` does not
 * apply to requests. A `document` (any JSON in the route schemas, checked by
 * the package) is described by the document model.
 */
function requestSchema(schema: z.ZodType): JsonSchema {
	const documentRef = `#/components/schemas/${DOCUMENT_MODEL}`;
	const {
		$schema: _,
		$defs,
		...json
	} = z.toJSONSchema(schema, {
		io: 'input',
		override: ctx => {
			delete ctx.jsonSchema.readOnly;
			if (ctx.zodSchema === templateAttributeValueSchema) {
				for (const key of Object.keys(ctx.jsonSchema)) delete ctx.jsonSchema[key];
				ctx.jsonSchema.$ref = documentRef;
			}
		},
		unrepresentable: 'any',
	});
	// The only local definition is the document, which Zod keeps apart because its schema is recursive.
	retargetRefs(json, id => {
		if ($defs?.[id]?.$ref !== documentRef) throw new Error(`Unexpected definition "${id}" in a request schema.`);
		return documentRef;
	});
	return json;
}

/** The query parameters of an object schema, one per field. */
function queryParameters(query: z.ZodObject) {
	return Object.entries(query.shape).map(([name, field]) => ({
		in: 'query' as const,
		name,
		required: !field.safeParse(undefined).success,
		schema: requestSchema(field),
	}));
}

function errorResponse(status: number) {
	return { content: { 'application/json': { schema: ref('Error') } }, description: STATUS_DESCRIPTIONS[status] ?? 'Error.' };
}

function successContent(spec: OperationSpec) {
	const alternatives = SUCCESS_ALTERNATIVES[spec.operationId];
	if (alternatives) return { 'application/json': { schema: { oneOf: alternatives.map(ref) } } };
	if (spec.success.schema) return { 'application/json': { schema: ref(spec.success.schema) } };
	return { 'application/json': { schema: { type: 'object' as const } } };
}

/** Turns an {@link OperationSpec} into an OpenAPI operation. */
function toOperation(spec: OperationSpec) {
	const pathParameters = [...spec.path.matchAll(/\{([^}]+)\}/g)].map(([, name = '']) => ({ in: 'path' as const, name, required: true, schema: PATH_PARAMETER_SCHEMAS[name] ?? UUID_SCHEMA }));
	const errors = [...new Set([...(spec.access === 'public' ? [] : AUTH_ERRORS), ...spec.errors])].sort((a, b) => a - b);
	const responses = Object.fromEntries([
		[String(spec.success.status), { content: successContent(spec), description: spec.success.description }],
		...errors.map(status => [String(status), errorResponse(status)]),
	]);
	return {
		description:
			spec.access === 'write'
				? `${spec.description} Requires a \`write\` key.`
				: spec.access === 'read'
					? `${spec.description} Requires a \`read\` or \`write\` key.`
					: spec.access === 'audit'
						? `${spec.description} Requires a key with the \`audit\` grant.`
						: spec.access === 'billing'
							? `${spec.description} Requires a key with the \`billing\` grant, which only the workspace owner can give.`
							: spec.description,
		operationId: spec.operationId,
		parameters: [...pathParameters, ...(spec.query ? queryParameters(spec.query) : [])],
		...(spec.body ? { requestBody: { content: { 'application/json': { schema: requestSchema(spec.body) } }, required: false } } : {}),
		responses,
		...(spec.access === 'public' ? { security: [] } : {}),
		summary: spec.summary,
		tags: [spec.tag],
	};
}

/** The reusable schemas, with references between them. */
function componentSchemas(): Record<string, JsonSchema> {
	const registry = z.registry<{ id: string }>();
	for (const [id, schema] of Object.entries(COMPONENT_SCHEMAS)) registry.add(schema, { id });
	const { schemas } = z.toJSONSchema(registry, { io: 'output', unrepresentable: 'any', uri: id => `#/components/schemas/${id}` });
	return Object.fromEntries(Object.entries(schemas).map(([id, { $schema: _, $id: __, ...schema }]) => [id, schema]));
}

/**
 * Builds the OpenAPI document.
 *
 * @param version - The API version shown in `info.version`.
 */
export function buildOpenApiDocument(version = '1.0.0') {
	const paths: Record<string, Partial<Record<HttpMethod, ReturnType<typeof toOperation>>>> = {};
	for (const spec of OPERATIONS) paths[spec.path] = { ...paths[spec.path], [spec.method]: toOperation(spec) };

	return {
		components: {
			schemas: { ...componentSchemas(), ...documentModelSchemas() },
			securitySchemes: {
				ApiKeyHeader: { description: 'A workspace API key.', in: 'header', name: API_KEY_HEADER, type: 'apiKey' },
				BearerAuth: { description: 'The same API key, as `Authorization: Bearer <key>`.', scheme: 'bearer', type: 'http' },
			},
		},
		info: {
			description: `The Templr REST API. Every request is scoped to the workspace of its API key. Errors share one shape (\`Error\`); their codes are: ${Object.keys(API_ERROR_STATUS).join(', ')}.`,
			license: { identifier: 'PolyForm-Noncommercial-1.0.0', name: 'PolyForm Noncommercial 1.0.0' },
			title: 'Templr API',
			version,
		},
		openapi: '3.1.0',
		paths,
		security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
		tags: [
			{ description: 'Read and render templates.', name: 'Templates' },
			{ description: 'Upload, search and organize template images and their folders.', name: 'Assets' },
			{ description: 'Read the workspace audit log.', name: 'Audit' },
			{ description: "Read the payments of the workspace owner's subscription.", name: 'Billing' },
			{ description: 'This document.', name: 'Contract' },
		],
	};
}

/** The OpenAPI document. */
export type OpenApiDocument = ReturnType<typeof buildOpenApiDocument>;
