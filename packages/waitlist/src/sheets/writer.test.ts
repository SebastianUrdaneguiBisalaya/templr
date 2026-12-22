import { describe, expect, test } from 'bun:test';
import { sheetsConfigFromEnv } from './config';
import { createSheetsWriter } from './writer';

const config = { clientEmail: 'bot@example.iam.gserviceaccount.com', privateKey: 'key', sheetName: 'Wait list', spreadsheetId: 'sheet-id' };

function writerAnswering(status: number, body = '{}') {
	const calls: { readonly url: string; readonly init: RequestInit }[] = [];
	const writer = createSheetsWriter(config, {
		fetch: (url, init) => {
			calls.push({ init, url });
			return Promise.resolve(new Response(body, { status }));
		},
		getAccessToken: () => Promise.resolve('token'),
	});
	return { calls, writer };
}

describe('createSheetsWriter', () => {
	test('appends the row as raw text', async () => {
		const { calls, writer } = writerAnswering(200);
		expect((await writer.append(['a', 'b'])).ok).toBe(true);
		expect(calls[0]?.url).toBe("https://sheets.googleapis.com/v4/spreadsheets/sheet-id/values/'Wait%20list'!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS");
		expect(calls[0]?.init.body).toBe('{"values":[["a","b"]]}');
	});

	test('reports a sheet the account cannot edit', async () => {
		const result = await writerAnswering(403).writer.append(['a']);
		expect(result.ok === false && result.error.code).toBe('unauthorized');
	});

	test('keeps the reason Google gives', async () => {
		const result = await writerAnswering(400, '{"error":{"message":"Unable to parse range"}}').writer.append(['a']);
		expect(result.ok === false && result.error.message).toBe('Google Sheets answered 400. Unable to parse range');
	});

	test('keeps the reason the token failed', async () => {
		const writer = createSheetsWriter(config, {
			fetch: () => Promise.resolve(new Response('{}')),
			getAccessToken: () => Promise.reject(new Error('invalid_grant')),
		});
		const result = await writer.append(['a']);
		expect(result.ok === false && result.error.message).toBe('Could not reach Google Sheets. invalid_grant');
	});
});

describe('sheetsConfigFromEnv', () => {
	test('restores the line breaks of the key and defaults the tab', () => {
		const result = sheetsConfigFromEnv({ WAITLIST_GOOGLE_CLIENT_EMAIL: 'a@b.c', WAITLIST_GOOGLE_PRIVATE_KEY: 'line1\\nline2', WAITLIST_SPREADSHEET_ID: 'id' });
		expect(result.ok && result.data.privateKey).toBe('line1\nline2');
		expect(result.ok && result.data.sheetName).toBe('Waitlist');
	});

	test('fails without the variables', () => {
		const result = sheetsConfigFromEnv({});
		expect(result.ok === false && result.error.code).toBe('invalid_configuration');
	});
});
