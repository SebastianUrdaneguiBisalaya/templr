/**
 * The Zod schemas of the REST API v1 contract. Request schemas are the ones
 * the routes validate with; response schemas describe what the routes send
 * and are kept in sync with the package types by tests. The OpenAPI document
 * (`openapi.ts`) is generated from both.
 *
 * Imports only side-effect-free entries, so the contract can be built and
 * tested without the database or the environment.
 *
 * @module
 */

import { createUploadInputSchema } from '@templr/assets/schemas';
import { pageQuerySchema } from '@templr/database/pagination';
import {
	templateAttributeValueSchema,
	templateDocumentSchema,
	templateListQuerySchema,
	templateMarkSchema,
	templateNodeSchema,
	templateValuesSchema,
	templateVariableChangeSchema,
} from '@templr/templates/schemas';
import { z } from 'zod';
import { draftQuerySchema } from '../http/draft';
import { API_ERROR_STATUS } from '../http/responses';

/* Requests */

/** `GET /api/v1/templates`: `cursor`, `limit` and `draft`. */
export const templateListQuery = templateListQuerySchema.extend(draftQuerySchema.shape);

/** `GET /api/v1/templates/:id`, its variables and the render route: `draft`. */
export const templateQuery = draftQuerySchema;

/** `POST /api/v1/templates/:id/render`: values for the placeholders, by key; missing keys use the placeholder's fallback. */
export const renderBody = z.object({ values: templateValuesSchema.optional() });

/** `PATCH /api/v1/templates/:id/variables/:key`: the new key, the new fallback (`null` for nothing) or both. */
export const updateVariableBody = templateVariableChangeSchema;

/** `GET /api/v1/assets`: `cursor` and `limit`. */
export const assetListQuery = pageQuerySchema;

/** `GET /api/v1/audit-events`: `cursor` and `limit`. */
export const auditEventListQuery = pageQuerySchema;

/** `POST /api/v1/assets`: the image about to be uploaded, with an optional file name. */
export const createUploadBody = createUploadInputSchema;

/* Responses (dates are ISO 8601 strings in JSON) */

const timestamp = z.iso.datetime({ offset: true });

/** A template without its document. */
export const templateSummary = z.strictObject({ createdAt: timestamp, id: z.uuid(), name: z.string(), updatedAt: timestamp, workspaceId: z.uuid() });

/** A template with its draft document. */
export const template = templateSummary.extend({ document: templateDocumentSchema });

/** A published version without its document. */
export const templateVersionSummary = z.strictObject({ id: z.uuid(), name: z.string(), publishedAt: timestamp, templateId: z.uuid(), version: z.int().min(1), workspaceId: z.uuid() });

/** A published version with its document. */
export const templateVersion = templateVersionSummary.extend({ document: templateDocumentSchema });

/** A rendered email. */
export const renderedTemplate = z.strictObject({ html: z.string(), text: z.string() });

/** A variable of a template: the key its value is sent with, and what renders without one (`null` for nothing). */
export const templateVariable = z.strictObject({ fallback: z.string().nullable(), key: z.string() });

/** Every variable of a template, once per key, in document order; not paginated. */
export const templateVariableList = z.strictObject({ items: z.array(templateVariable) });

/**
 * A page of a list: `nextCursor` is `null` on the last page; `total` counts
 * the whole list.
 *
 * @param item - The schema of an item.
 */
export function page<S extends z.ZodType>(item: S) {
	return z.strictObject({ items: z.array(item), nextCursor: z.string().nullable(), total: z.int().min(0) });
}

/** An uploaded image with its public URL. */
export const asset = z.strictObject({ contentType: z.string(), createdAt: timestamp, id: z.uuid(), name: z.string().nullable(), sizeBytes: z.int().min(1), url: z.url(), workspaceId: z.uuid() });

/** A pending upload: send `upload.fields`, then the file, as `multipart/form-data` to `upload.url`. */
export const assetUpload = z.strictObject({
	assetId: z.uuid(),
	expiresAt: timestamp,
	upload: z.strictObject({ fields: z.record(z.string(), z.string()), url: z.url() }),
	url: z.url(),
});

/** A recorded event of the workspace audit log. `metadata` holds its non-secret details, which depend on the action. */
export const auditEvent = z.strictObject({
	action: z.string().meta({ description: 'What happened, e.g. `template.published`.' }),
	actor: z.strictObject({ id: z.string(), type: z.enum(['user', 'api_key']) }).meta({ description: 'Who did it: a member (`user`, by user id) or an API key (`api_key`, by key id).' }),
	createdAt: timestamp,
	id: z.uuid(),
	metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
	resourceExists: z.boolean().meta({ description: 'Whether the template or component still exists; always `false` for other resources.' }),
	resourceId: z.string(),
	resourceType: z.string().meta({ description: 'What it happened to, e.g. `template`.' }),
});

/** The id of a deleted resource. */
export const deleted = z.strictObject({ id: z.uuid() });

/** Every error code the API returns. */
export const API_ERROR_CODES: readonly string[] = Object.keys(API_ERROR_STATUS);

/** The body of every error response. */
export const apiError = z.strictObject({
	error: z.strictObject({
		code: z.string().meta({ enum: [...API_ERROR_CODES] }),
		issues: z.array(z.string()).meta({ description: 'Every validation problem found; empty for other errors.' }),
		message: z.string(),
	}),
});

/** Pages of each list. */
export const templateSummaryPage = page(templateSummary);
export const templateVersionSummaryPage = page(templateVersionSummary);
export const assetPage = page(asset);
export const auditEventPage = page(auditEvent);

/** The reusable response schemas, by their name in `components.schemas`. */
export const COMPONENT_SCHEMAS = {
	Asset: asset,
	AssetPage: assetPage,
	AssetUpload: assetUpload,
	AuditEvent: auditEvent,
	AuditEventPage: auditEventPage,
	Deleted: deleted,
	Error: apiError,
	JsonValue: templateAttributeValueSchema,
	RenderedTemplate: renderedTemplate,
	Template: template,
	TemplateDocument: templateDocumentSchema,
	TemplateMark: templateMarkSchema,
	TemplateNode: templateNodeSchema,
	TemplateSummary: templateSummary,
	TemplateSummaryPage: templateSummaryPage,
	TemplateVariable: templateVariable,
	TemplateVariableList: templateVariableList,
	TemplateVersion: templateVersion,
	TemplateVersionSummary: templateVersionSummary,
	TemplateVersionSummaryPage: templateVersionSummaryPage,
} as const;

/** The name of a reusable response schema. */
export type ComponentName = keyof typeof COMPONENT_SCHEMAS;
