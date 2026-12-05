/**
 * Zod schemas of the Templr REST API v1 responses, and the types inferred
 * from them. Every response is validated before it reaches the caller.
 * Unknown fields are dropped, so newer servers that add fields keep working
 * with this SDK. Results are frozen. Timestamps become `Date` objects.
 *
 * @module
 */

import { z } from 'zod';

/** A JSON value. */
export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/** The image types the API accepts for uploads. */
export type ImageContentType = 'image/gif' | 'image/jpeg' | 'image/png' | 'image/webp';

const jsonValue: z.ZodType<JsonValue> = z.json();

const timestamp = z.iso.datetime({ offset: true }).transform(value => new Date(value));

const attrs = z.record(z.string(), jsonValue).readonly();

/** A mark applied to text in a template document, e.g. bold or a link. */
export interface TemplateMark {
	readonly attrs?: Readonly<Record<string, JsonValue>> | undefined;
	readonly type: string;
}

/** A node of a template document, e.g. a paragraph, an image or a text run. */
export interface TemplateNode {
	readonly attrs?: Readonly<Record<string, JsonValue>> | undefined;
	readonly content?: readonly TemplateNode[] | undefined;
	readonly marks?: readonly TemplateMark[] | undefined;
	readonly text?: string | undefined;
	readonly type: string;
}

/** The editable document of a template. */
export interface TemplateDocument {
	readonly content: readonly TemplateNode[];
	readonly type: 'doc';
}

const templateMark: z.ZodType<TemplateMark> = z.object({ attrs: attrs.optional(), type: z.string() }).readonly();

const templateNode: z.ZodType<TemplateNode> = z
	.object({
		attrs: attrs.optional(),
		get content() {
			return z.array(templateNode).readonly().optional();
		},
		marks: z.array(templateMark).readonly().optional(),
		text: z.string().optional(),
		type: z.string(),
	})
	.readonly();

const templateDocument: z.ZodType<TemplateDocument> = z.object({ content: z.array(templateNode).readonly(), type: z.literal('doc') }).readonly();

const templateSummaryShape = { createdAt: timestamp, id: z.string(), name: z.string(), updatedAt: timestamp, workspaceId: z.string() };

const templateVersionSummaryShape = {
	id: z.string(),
	name: z.string(),
	publishedAt: timestamp,
	templateId: z.string(),
	version: z.number().int(),
	workspaceId: z.string(),
};

/** A template without its document (the draft editors work on). */
export const templateSummarySchema = z.object(templateSummaryShape).readonly();

const templateShape = {
	...templateSummaryShape,
	// Instances older than brand kits return no `brandKitId`.
	brandKitId: z.string().nullable().default(null),
	document: templateDocument,
};

/** A template with its draft document. */
export const templateSchema = z.object(templateShape).readonly();

/** A template created or updated through the API, with the link that opens it in the editor. */
export const savedTemplateSchema = z.object({ ...templateShape, editorUrl: z.string() }).readonly();

/** A published version of a template, without its document. */
export const templateVersionSummarySchema = z.object(templateVersionSummaryShape).readonly();

/** A published version of a template, with its document. */
export const templateVersionSchema = z.object({ ...templateVersionSummaryShape, document: templateDocument }).readonly();

/** A rendered email: the HTML and its plain text version. */
export const renderedTemplateSchema = z.object({ html: z.string(), text: z.string() }).readonly();

/** A variable of a template: the key its value is sent with, and what renders without one (`null` for nothing). */
export const templateVariableSchema = z.object({ fallback: z.string().nullable(), key: z.string() }).readonly();

/** Every variable of a template, once per key, in document order. */
export const templateVariableListSchema = z.object({ items: z.array(templateVariableSchema).readonly() }).readonly();

/** An uploaded image with its public URL. */
export const assetSchema = z
	.object({
		contentType: z.string(),
		createdAt: timestamp,
		// Instances older than folders, descriptions, sizes in pixels or previews do not return them.
		description: z.string().nullable().default(null),
		folderId: z.string().nullable().default(null),
		height: z.number().int().nullable().default(null),
		id: z.string(),
		// Instances older than the file name return no `name`.
		name: z.string().nullable().default(null),
		previewUrl: z.string().optional(),
		sizeBytes: z.number().int(),
		url: z.string(),
		width: z.number().int().nullable().default(null),
		workspaceId: z.string(),
	})
	.transform(asset => ({ ...asset, previewUrl: asset.previewUrl ?? asset.url }))
	.readonly();

/** A folder of images. */
export const assetFolderSchema = z.object({ assetCount: z.number().int(), createdAt: timestamp, id: z.string(), name: z.string(), updatedAt: timestamp, workspaceId: z.string() }).readonly();

/** Every folder of the workspace. */
export const assetFolderListSchema = z.object({ items: z.array(assetFolderSchema).readonly() }).readonly();

/** Where and how to upload the file of a pending image upload. */
export const presignedUploadSchema = z.object({ fields: z.record(z.string(), z.string()).readonly(), url: z.string() }).readonly();

/** A pending image upload. */
export const assetUploadSchema = z.object({ assetId: z.string(), expiresAt: timestamp, upload: presignedUploadSchema, url: z.string() }).readonly();

/** The id of a deleted resource. */
export const deletedSchema = z.object({ id: z.string() }).readonly();

/** The OpenAPI document served by an instance. */
export const openApiDocumentSchema = z.record(z.string(), jsonValue).readonly();

/**
 * The schema of a page of a list.
 *
 * @param item - The schema of an item.
 */
export function pageSchema<Item extends z.ZodType>(item: Item) {
	return z.object({ items: z.array(item).readonly(), nextCursor: z.string().nullable(), total: z.number().int() }).readonly();
}

export const auditEventSchema = z
	.object({
		action: z.string(),
		actor: z.object({ id: z.string(), type: z.enum(['user', 'api_key']) }).readonly(),
		createdAt: timestamp,
		id: z.string(),
		metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).readonly(),
		resourceExists: z.boolean(),
		resourceId: z.string(),
		resourceType: z.string(),
	})
	.readonly();

export const paymentSchema = z
	.object({
		amount: z.number(),
		amountRefunded: z.number(),
		cardLastFourDigits: z.string().nullable(),
		createdAt: timestamp,
		currency: z.string(),
		id: z.string(),
		paidAt: timestamp.nullable(),
		paymentMethodId: z.string().nullable(),
		receiptUrl: z.string().nullable(),
		status: z.string(),
	})
	.readonly();

/** The body of every error response. */
export const errorBodySchema = z.object({ error: z.object({ code: z.string(), issues: z.array(z.string()), message: z.string() }) });

/**
 * A page of a list. Pass `nextCursor` as `cursor` to get the next page; it is
 * `null` on the last page. `total` counts the whole list.
 */
export interface Page<Item> {
	readonly items: readonly Item[];
	readonly nextCursor: string | null;
	readonly total: number;
}

/** A template without its document (the draft editors work on). */
export type TemplateSummary = z.output<typeof templateSummarySchema>;

/** A template with its draft document. */
export type Template = z.output<typeof templateSchema>;

/**
 * A template created or updated through the API, with `editorUrl`: the page
 * of the app that opens it in the editor (the editor shows the templates of
 * the user's active workspace).
 */
export type SavedTemplate = z.output<typeof savedTemplateSchema>;

/** A published version of a template, without its document. */
export type TemplateVersionSummary = z.output<typeof templateVersionSummarySchema>;

/** A published version of a template, with its document. */
export type TemplateVersion = z.output<typeof templateVersionSchema>;

/** A variable of a template: the key its value is sent with, and what renders without one (`null` for nothing). */
export type TemplateVariable = z.output<typeof templateVariableSchema>;

/** A rendered email: `html` and its plain `text` version. */
export type RenderedTemplate = z.output<typeof renderedTemplateSchema>;

/**
 * An uploaded image: its public `url` and `previewUrl` (a WebP of at most 256
 * pixels on its longest side; the image `url` for images uploaded before
 * previews existed), its `folderId` (`null` at the root), its `description`
 * (the alt text; `null` until someone writes one) and its `width` and
 * `height` in pixels, read from the image by the server (`null` for images
 * uploaded before they were read).
 */
export type Asset = z.output<typeof assetSchema>;

/** A folder of images, with how many images it holds (`assetCount`). */
export type AssetFolder = z.output<typeof assetFolderSchema>;

/**
 * A recorded event of the workspace audit log: who did it (`actor`, a member
 * by user id or an API key by key id), what happened (`action`, e.g.
 * `template.published`), to which resource, and its non-secret details
 * (`metadata`, which depend on the action). `resourceExists` tells whether a
 * template or component still exists; it is always `false` for other resources.
 */
export type AuditEvent = z.output<typeof auditEventSchema>;

/**
 * A payment of the workspace owner's subscription: its `amount`, the
 * `amountRefunded` (`0` when nothing was refunded) and the `currency` (an ISO
 * 4217 code, e.g. `USD`); the card brand (`paymentMethodId`, e.g. `visa`) and
 * its last four digits, when known; its `status` as Mercado Pago reports it
 * (e.g. `approved`, `rejected`, `refunded`); when it was created and, once
 * approved, paid (`paidAt`). `receiptUrl` opens the receipt in the app, where
 * the workspace owner can print it as PDF; it is `null` when the payment has
 * no receipt (only approved payments get one).
 */
export type Payment = z.output<typeof paymentSchema>;

/**
 * Where and how to upload the file of a pending image upload: send every
 * entry of `fields`, then the file as the last field, as `multipart/form-data`
 * to `url`.
 */
export type PresignedUpload = z.output<typeof presignedUploadSchema>;

/**
 * A pending image upload: upload the file with `upload` before `expiresAt`,
 * then confirm it with `assetId`. `url` is the public URL the image will have.
 */
export type AssetUpload = z.output<typeof assetUploadSchema>;

/** The id of a deleted resource. */
export type Deleted = z.output<typeof deletedSchema>;

/** The OpenAPI 3.1 document served by an instance. */
export type OpenApiDocument = z.output<typeof openApiDocumentSchema>;
