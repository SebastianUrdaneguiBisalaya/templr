import { describe, expect, test } from 'bun:test';
import type { ActionErrorCode } from '../actions/result';
import { THUMBNAIL_MAX_AGE_SECONDS, thumbnailResponse } from './thumbnail';

function failed(code: ActionErrorCode) {
	return thumbnailResponse({ error: { code, issues: [], message: 'Failed.' }, ok: false });
}

describe('thumbnailResponse', () => {
	test("always shows the email in light mode, whatever the viewer's system uses", async () => {
		const response = thumbnailResponse({ data: { html: '<style>@media (prefers-color-scheme: dark){p{color:#fff}}</style><p>Hi</p>' }, ok: true });

		expect(await response.text()).toContain('@media (max-width: -1px)');
	});

	test('returns the HTML as a sandboxed, privately cached document', async () => {
		const response = thumbnailResponse({ data: { html: '<p>Hello</p>' }, ok: true });

		expect(response.status).toBe(200);
		expect(await response.text()).toBe('<style data-templr-preview>:root{color-scheme:light}</style><p>Hello</p>');
		expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
		expect(response.headers.get('cache-control')).toBe(`private, max-age=${THUMBNAIL_MAX_AGE_SECONDS}`);
		expect(response.headers.get('content-security-policy')).toStartWith('sandbox;');
		expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
	});

	test('returns 401 without a session', () => {
		expect(failed('unauthorized').status).toBe(401);
	});

	test('returns 404 for resources the caller cannot access', () => {
		for (const code of ['not_found', 'forbidden', 'invalid_input', 'invalid_document'] as const) expect(failed(code).status).toBe(404);
	});

	test('returns 500 for server errors', () => {
		for (const code of ['database_error', 'render_failed'] as const) expect(failed(code).status).toBe(500);
	});

	test('never caches an error', async () => {
		const response = failed('not_found');

		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(await response.text()).toBe('');
	});
});
