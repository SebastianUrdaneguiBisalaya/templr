/** Sample API responses, in the JSON shape the API sends; validated against the OpenAPI document. */

import type { JsonValue } from '../src/schemas.js';

export const TEMPLATE_ID = '2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01';
export const VERSION_ID = '6d7c8b9a-0e1f-4a2b-8c3d-4e5f6a7b8c9d';
export const WORKSPACE_ID = '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d';
export const ASSET_ID = '0c1d2e3f-4a5b-4c6d-8e7f-8a9b0c1d2e3f';

export const DOCUMENT = {
	content: [
		{
			attrs: { align: 'left', spacing: null },
			content: [
				{ text: 'Hello ', type: 'text' },
				{ attrs: { fallback: 'there', key: 'name' }, type: 'placeholder' },
				{ marks: [{ type: 'bold' }], text: '!', type: 'text' },
			],
			type: 'paragraph',
		},
	],
	type: 'doc',
} satisfies JsonValue;

export const TEMPLATE_SUMMARY = {
	createdAt: '2026-11-01T10:00:00.000Z',
	id: TEMPLATE_ID,
	name: 'Welcome',
	updatedAt: '2026-11-02T12:30:00.000Z',
	workspaceId: WORKSPACE_ID,
} satisfies JsonValue;

export const TEMPLATE = { ...TEMPLATE_SUMMARY, brandKitId: null, document: DOCUMENT } satisfies JsonValue;

/** A document as clients write it: it matches the document model. */
export const WRITTEN_DOCUMENT = {
	content: [
		{
			content: [
				{ text: 'Hello ', type: 'text' },
				{ attrs: { fallback: 'there', key: 'name' }, type: 'variable' },
				{ marks: [{ type: 'bold' }], text: '!', type: 'text' },
			],
			type: 'paragraph',
		},
	],
	type: 'doc',
} satisfies JsonValue;

export const SAVED_TEMPLATE = { ...TEMPLATE, document: WRITTEN_DOCUMENT, editorUrl: `https://templr.example.com/templates/${TEMPLATE_ID}` } satisfies JsonValue;

export const TEMPLATE_VERSION_SUMMARY = {
	id: VERSION_ID,
	name: 'Welcome',
	publishedAt: '2026-11-03T08:15:00.000Z',
	templateId: TEMPLATE_ID,
	version: 3,
	workspaceId: WORKSPACE_ID,
} satisfies JsonValue;

export const TEMPLATE_VERSION = { ...TEMPLATE_VERSION_SUMMARY, document: DOCUMENT } satisfies JsonValue;

export const TEMPLATE_VERSION_SUMMARY_PAGE = { items: [TEMPLATE_VERSION_SUMMARY], nextCursor: 'cursor-2', total: 21 } satisfies JsonValue;

export const TEMPLATE_SUMMARY_PAGE = { items: [TEMPLATE_SUMMARY], nextCursor: null, total: 1 } satisfies JsonValue;

export const RENDERED_TEMPLATE = { html: '<!DOCTYPE html><html><body>Hello Ada!</body></html>', text: 'Hello Ada!' } satisfies JsonValue;

export const TEMPLATE_VARIABLE = { fallback: 'there', key: 'name' } satisfies JsonValue;

export const TEMPLATE_VARIABLE_LIST = { items: [TEMPLATE_VARIABLE, { fallback: null, key: 'plan' }] } satisfies JsonValue;

export const ASSET = {
	contentType: 'image/png',
	createdAt: '2026-11-04T09:00:00.000Z',
	description: null,
	folderId: null,
	height: 64,
	id: ASSET_ID,
	name: 'logo.png',
	previewUrl: 'https://cdn.example.com/assets/logo.preview.webp',
	sizeBytes: 2048,
	url: 'https://cdn.example.com/assets/logo.png',
	width: 128,
	workspaceId: WORKSPACE_ID,
} satisfies JsonValue;

export const ASSET_PAGE = { items: [ASSET], nextCursor: null, total: 1 } satisfies JsonValue;

export const ASSET_FOLDER_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

export const ASSET_FOLDER = {
	assetCount: 3,
	createdAt: '2026-11-04T09:00:00.000Z',
	id: ASSET_FOLDER_ID,
	name: 'Summer sale',
	updatedAt: '2026-11-04T09:00:00.000Z',
	workspaceId: WORKSPACE_ID,
} satisfies JsonValue;

export const ASSET_FOLDER_LIST = { items: [ASSET_FOLDER] } satisfies JsonValue;

export const ASSET_UPLOAD = {
	assetId: ASSET_ID,
	expiresAt: '2026-11-04T09:10:00.000Z',
	upload: { fields: { key: 'assets/logo.png', policy: 'abc' }, url: 'https://bucket.example.com/' },
	url: 'https://cdn.example.com/assets/logo.png',
} satisfies JsonValue;

export const DELETED = { id: ASSET_ID } satisfies JsonValue;

export const AUDIT_EVENT = {
	action: 'template.updated',
	actor: { id: 'user-1', type: 'user' },
	createdAt: '2026-12-01T10:00:00.000Z',
	id: '8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918',
	metadata: { documentChanged: true, name: 'Welcome' },
	resourceExists: true,
	resourceId: TEMPLATE_ID,
	resourceType: 'template',
} satisfies JsonValue;

export const AUDIT_EVENT_PAGE = { items: [AUDIT_EVENT], nextCursor: null, total: 1 } satisfies JsonValue;

export const PAYMENT = {
	amount: 19.9,
	amountRefunded: 0,
	cardLastFourDigits: '4242',
	createdAt: '2026-12-01T10:00:00.000Z',
	currency: 'USD',
	id: '3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a',
	paidAt: '2026-12-01T10:00:05.000Z',
	paymentMethodId: 'visa',
	receiptUrl: 'https://app.example.com/subscription?receipt=3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a',
	status: 'approved',
} satisfies JsonValue;

export const PAYMENT_PAGE = { items: [PAYMENT], nextCursor: null, total: 1 } satisfies JsonValue;

/** An error response body. */
export function errorBody(code: string, message: string, issues: readonly string[] = []): JsonValue {
	return { error: { code, issues, message } };
}

/** One sample per component schema of the OpenAPI document, by component name. */
export const SAMPLES: Readonly<Record<string, JsonValue>> = {
	Asset: ASSET,
	AssetFolder: ASSET_FOLDER,
	AssetFolderList: ASSET_FOLDER_LIST,
	AssetPage: ASSET_PAGE,
	AssetUpload: ASSET_UPLOAD,
	AuditEvent: AUDIT_EVENT,
	AuditEventPage: AUDIT_EVENT_PAGE,
	Payment: PAYMENT,
	PaymentPage: PAYMENT_PAGE,
	Deleted: DELETED,
	Error: errorBody('validation_error', 'Invalid body.', ['values.name: expected string']),
	RenderedTemplate: RENDERED_TEMPLATE,
	SavedTemplate: SAVED_TEMPLATE,
	Template: TEMPLATE,
	TemplateDocumentModel: WRITTEN_DOCUMENT,
	TemplateDocument: DOCUMENT,
	TemplateSummary: TEMPLATE_SUMMARY,
	TemplateSummaryPage: TEMPLATE_SUMMARY_PAGE,
	TemplateVariable: TEMPLATE_VARIABLE,
	TemplateVariableList: TEMPLATE_VARIABLE_LIST,
	TemplateVersion: TEMPLATE_VERSION,
	TemplateVersionSummary: TEMPLATE_VERSION_SUMMARY,
	TemplateVersionSummaryPage: TEMPLATE_VERSION_SUMMARY_PAGE,
};
