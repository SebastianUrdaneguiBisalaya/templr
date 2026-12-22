/**
 * Appends rows to a private Google Sheet with a service account, through the
 * Sheets API.
 *
 * @module
 */

import { JWT } from 'google-auth-library';
import { z } from 'zod';
import { failure, success, type WaitlistResult } from '../errors';
import type { SheetsConfig } from './config';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const TIMEOUT_MS = 10_000;

/** The body of a failed Sheets API request. */
const googleErrorSchema = z.object({ error: z.object({ message: z.string() }) });

/** Why Google rejected a request, or an empty string when the body does not say. */
async function reasonOf(response: Response): Promise<string> {
	const parsed = googleErrorSchema.safeParse(await response.json().catch(() => null));
	return parsed.success ? ` ${parsed.data.error.message}` : '';
}

/** Stores one row of the waitlist. */
export interface RowWriter {
	append(values: readonly string[]): Promise<WaitlistResult<null>>;
}

/** The network calls of the writer, replaceable in tests. */
export interface SheetsTransport {
	readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
	/** An access token of the service account. */
	readonly getAccessToken: () => Promise<string | null | undefined>;
}

function googleTransport(config: SheetsConfig): SheetsTransport {
	const client = new JWT({ email: config.clientEmail, key: config.privateKey, scopes: [SCOPE] });
	return {
		fetch: (url, init) => fetch(url, init),
		getAccessToken: async () => (await client.getAccessToken()).token,
	};
}

/** The URL that appends after the last row of the sheet; `RAW` stores values as text, never as formulas. */
function appendUrl({ sheetName, spreadsheetId }: SheetsConfig): string {
	const range = encodeURIComponent(`'${sheetName.replaceAll("'", "''")}'!A1`);
	return `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
}

/**
 * Builds the writer of a Google Sheet.
 *
 * @param config - The service account and the sheet.
 * @param transport - The network calls; the Google ones by default.
 */
export function createSheetsWriter(config: SheetsConfig, transport: SheetsTransport = googleTransport(config)): RowWriter {
	return {
		async append(values) {
			try {
				const token = await transport.getAccessToken();
				if (!token) return failure('unauthorized', 'Google did not return an access token.');
				const response = await transport.fetch(appendUrl(config), {
					body: JSON.stringify({ values: [values] }),
					headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
					method: 'POST',
					signal: AbortSignal.timeout(TIMEOUT_MS),
				});
				if (response.ok) return success(null);
				const code = response.status === 401 || response.status === 403 ? 'unauthorized' : 'transport_error';
				return failure(code, `Google Sheets answered ${response.status}.${await reasonOf(response)}`);
			} catch (thrown) {
				const cause = thrown instanceof Error ? thrown : new Error('Unexpected failure.', { cause: thrown });
				return failure('transport_error', `Could not reach Google Sheets. ${cause.message}`, cause);
			}
		},
	};
}
