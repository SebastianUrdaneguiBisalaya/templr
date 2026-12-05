import { describe, expect, test } from 'bun:test';
import type { Asset, AssetFolder, AssetUpload } from '@templr/assets';
import type { RenderedTemplate, Template, TemplateVariable, TemplateVersion } from '@templr/templates';
import type { z } from 'zod';
import type { ApiPayment } from './payments';
import { API_ERROR_CODES, apiError, asset, assetFolderList, assetUpload, page, payment, renderedTemplate, template, templateVariableList, templateVersion } from './schemas';

/** What a client receives: the value serialized to JSON, as `Response.json` does. */
const overTheWire = <T>(value: T) => JSON.parse(JSON.stringify(value));

/** Parses the JSON form of a package value with a strict response schema, so a field added to the package type fails here. */
const expectMatches = <T>(schema: z.ZodType, value: T) => expect(schema.safeParse(overTheWire(value)).error).toBeUndefined();

const at = new Date('2026-11-30T12:00:00Z');
const document = {
	content: [
		{
			content: [
				{ text: 'Hi ', type: 'text' },
				{ attrs: { fallback: 'friend', key: 'name' }, type: 'variable' },
			],
			type: 'paragraph',
		},
	],
	type: 'doc' as const,
};

describe('response schemas match the package types', () => {
	test('templates and versions', () => {
		const draft: Template = {
			brandKitId: null,
			createdAt: at,
			document,
			id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
			name: 'Welcome',
			updatedAt: at,
			workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
		};
		const version: TemplateVersion = { document, id: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a', name: 'Welcome', publishedAt: at, templateId: draft.id, version: 2, workspaceId: draft.workspaceId };
		const rendered: RenderedTemplate = { html: '<p>Hi friend</p>', text: 'Hi friend' };

		expectMatches(template, draft);
		expectMatches(templateVersion, version);
		expectMatches(renderedTemplate, rendered);
		expectMatches(page(template), { items: [draft], nextCursor: null, total: 1 });
	});

	test('template variables', () => {
		const variables: readonly TemplateVariable[] = [
			{ fallback: 'friend', key: 'name' },
			{ fallback: null, key: 'plan' },
		];

		expectMatches(templateVariableList, { items: variables });
	});

	test('assets and uploads', () => {
		const image: Asset = {
			contentType: 'image/png',
			createdAt: at,
			description: 'The company logo',
			folderId: '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d',
			height: 64,
			id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
			name: 'logo.png',
			previewUrl: 'https://cdn.example.com/w/a.preview.webp',
			sizeBytes: 2048,
			url: 'https://cdn.example.com/w/a.png',
			width: 128,
			workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
		};
		const upload: AssetUpload = { assetId: image.id, expiresAt: at, upload: { fields: { key: 'w/a.png', Policy: 'abc' }, url: 'https://bucket.example.com' }, url: image.url };

		expectMatches(asset, image);
		expectMatches(assetUpload, upload);
		expectMatches(asset, { ...image, description: null, folderId: null, height: null, previewUrl: image.url, width: null });
	});

	test('asset folders', () => {
		const folder: AssetFolder = {
			assetCount: 3,
			createdAt: at,
			id: '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d',
			name: 'Summer sale',
			updatedAt: at,
			workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
		};

		expectMatches(assetFolderList, { items: [folder] });
	});

	test('payments', () => {
		const paid: ApiPayment = {
			amount: 19.9,
			amountRefunded: 0,
			cardLastFourDigits: '4242',
			createdAt: at,
			currency: 'USD',
			id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
			paidAt: at,
			paymentMethodId: 'visa',
			receiptUrl: 'https://app.example.com/subscription?receipt=0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
			status: 'approved',
		};

		expectMatches(payment, paid);
		expectMatches(payment, { ...paid, cardLastFourDigits: null, paidAt: null, paymentMethodId: null, receiptUrl: null, status: 'rejected' });
	});

	test('reject unknown fields, so the contract never hides a change', () => {
		expect(renderedTemplate.safeParse({ html: '', subject: 'extra', text: '' }).success).toBe(false);
	});

	test('errors list every code the API returns', () => {
		expect(API_ERROR_CODES).toEqual(expect.arrayContaining(['unauthorized', 'not_found', 'payload_too_large', 'upload_missing', 'storage_not_configured']));
		expect(apiError.safeParse({ error: { code: 'not_found', issues: [], message: 'Template not found.' } }).success).toBe(true);
	});
});
