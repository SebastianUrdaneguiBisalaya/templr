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

import { assetSearchSchema, createUploadInputSchema, importAssetInputSchema, updateAssetInputSchema } from '@templr/assets/schemas';
import { pageQuerySchema } from '@templr/database/pagination';
import { BILLING_PAYMENT_STATUSES } from '@templr/database/schema';
import {
	templateAttributeValueSchema,
	templateDocumentSchema,
	templateListQuerySchema,
	templateMarkSchema,
	templateNodeSchema,
	templateValuesSchema,
	templateVariableChangeSchema,
	writeTemplateChangesSchema,
	writeTemplateInputSchema,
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

/** `POST /api/v1/templates`: the name, the document and optionally the brand kit of the new template. */
export const createTemplateBody = writeTemplateInputSchema;

/** `PATCH /api/v1/templates/:id`: the name, the document, the brand kit (`null` for the workspace default) or several of them. */
export const updateTemplateBody = writeTemplateChangesSchema;

/** `PATCH /api/v1/templates/:id/variables/:key`: the new key, the new fallback (`null` for nothing) or both. */
export const updateVariableBody = templateVariableChangeSchema;

/** `GET /api/v1/assets`: `cursor`, `limit`, the folder (`root` for the images outside every folder) and a search. */
export const assetListQuery = pageQuerySchema.extend({
	folder: z
		.union([z.literal('root'), z.uuid()], { error: 'The folder must be `root` or a folder id.' })
		.optional()
		.meta({ description: 'Only the images of this folder: its id, or `root` for the images outside every folder. Every image when left out.' }),
	search: assetSearchSchema.optional().meta({ description: 'Only the images whose file name or description contains this text, whatever its case.' }),
});

/** `GET /api/v1/audit-events`: `cursor` and `limit`. */
export const auditEventListQuery = pageQuerySchema;

/** `GET /api/v1/payments`: `cursor` and `limit`. */
export const paymentListQuery = pageQuerySchema;

/** `POST /api/v1/assets`: the image about to be uploaded, with an optional file name and folder. */
export const createUploadBody = createUploadInputSchema;

/** `POST /api/v1/assets/import`: the public URL of an image, with an optional file name, folder and description. */
export const importAssetBody = importAssetInputSchema;

/** `PATCH /api/v1/assets/:id`: the description (`null` or empty to clear it), the folder (`null` for the root) or both. */
export const updateAssetBody = updateAssetInputSchema;

/* Responses (dates are ISO 8601 strings in JSON) */

const timestamp = z.iso.datetime({ offset: true });

/** A template without its document. */
export const templateSummary = z.strictObject({ createdAt: timestamp, id: z.uuid(), name: z.string(), updatedAt: timestamp, workspaceId: z.uuid() });

/** A template with its draft document and its brand kit (`null` for the workspace default). */
export const template = templateSummary.extend({ brandKitId: z.uuid().nullable(), document: templateDocumentSchema });

/** A template written through the API, with the link that opens it in the editor. */
export const savedTemplate = template.extend({
	editorUrl: z.url().meta({ description: "The page of the app that opens the template in the editor. The editor shows the templates of the user's active workspace." }),
});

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
export const asset = z.strictObject({
	contentType: z.string(),
	createdAt: timestamp,
	description: z.string().nullable().meta({ description: 'What the image shows, used as its alt text; `null` until someone describes it.' }),
	folderId: z.uuid().nullable().meta({ description: 'The folder the image is in; `null` at the root of the gallery.' }),
	height: z.int().min(1).nullable().meta({ description: 'The height in pixels, read from the image by the server; `null` for images uploaded before it was read.' }),
	id: z.uuid(),
	name: z.string().nullable(),
	previewUrl: z.url().meta({
		description: 'The public URL of a small WebP preview, at most 256 pixels on its longest side; the image URL itself for images uploaded before previews existed.',
	}),
	sizeBytes: z.int().min(1),
	url: z.url(),
	width: z.int().min(1).nullable().meta({ description: 'The width in pixels, read from the image by the server; `null` for images uploaded before it was read.' }),
	workspaceId: z.uuid(),
});

/** A folder of images. */
export const assetFolder = z.strictObject({
	assetCount: z.int().min(0).meta({ description: 'How many uploaded images it holds.' }),
	createdAt: timestamp,
	id: z.uuid(),
	name: z.string(),
	updatedAt: timestamp,
	workspaceId: z.uuid(),
});

/** Every folder of the workspace, by name; not paginated. */
export const assetFolderList = z.strictObject({ items: z.array(assetFolder) });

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

/** A payment of the subscription of the workspace owner. Never holds card numbers or tokens. */
export const payment = z.strictObject({
	amount: z.number().meta({ description: 'The charged amount, in `currency`.' }),
	amountRefunded: z.number().meta({ description: 'How much of the amount was refunded, in `currency`; `0` when nothing was.' }),
	cardLastFourDigits: z.string().nullable().meta({ description: 'The last four digits of the card, when known.' }),
	createdAt: timestamp,
	currency: z.string().meta({ description: 'The ISO 4217 code of the currency, e.g. `USD`.' }),
	id: z.uuid(),
	paidAt: timestamp.nullable().meta({ description: 'When the payment was approved; `null` while it is not.' }),
	paymentMethodId: z.string().nullable().meta({ description: 'The card brand, e.g. `visa`, when known.' }),
	receiptUrl: z.url().nullable().meta({
		description:
			'The page of the app that opens the receipt of the payment, where the workspace owner can print it as PDF; `null` when the payment has no receipt (only approved payments get one).',
	}),
	status: z.enum(BILLING_PAYMENT_STATUSES).meta({ description: 'The status of the payment, as Mercado Pago reports it.' }),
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
export const paymentPage = page(payment);

/** The reusable response schemas, by their name in `components.schemas`. */
export const COMPONENT_SCHEMAS = {
	Asset: asset,
	AssetFolder: assetFolder,
	AssetFolderList: assetFolderList,
	AssetPage: assetPage,
	AssetUpload: assetUpload,
	AuditEvent: auditEvent,
	AuditEventPage: auditEventPage,
	Deleted: deleted,
	Error: apiError,
	JsonValue: templateAttributeValueSchema,
	Payment: payment,
	PaymentPage: paymentPage,
	RenderedTemplate: renderedTemplate,
	SavedTemplate: savedTemplate,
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
