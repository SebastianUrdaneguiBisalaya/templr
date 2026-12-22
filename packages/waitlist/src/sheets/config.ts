/**
 * Reads the Google Sheet configuration from environment variables.
 *
 * | Variable | Required | Description |
 * | --- | --- | --- |
 * | `WAITLIST_GOOGLE_CLIENT_EMAIL` | yes | `client_email` of the service account key |
 * | `WAITLIST_GOOGLE_PRIVATE_KEY` | yes | `private_key` of that key; `\n` may be written literally |
 * | `WAITLIST_SPREADSHEET_ID` | yes | The id in the URL of the sheet |
 * | `WAITLIST_SHEET_NAME` | no | The tab that receives the rows (`Waitlist` by default) |
 *
 * @module
 */

import { z } from 'zod';
import { failure, success, type WaitlistResult } from '../errors';

/** The service account and the sheet that receives the rows. */
export interface SheetsConfig {
	readonly clientEmail: string;
	readonly privateKey: string;
	readonly sheetName: string;
	readonly spreadsheetId: string;
}

const required = (name: string) =>
	z
		.string({ error: `${name} is required.` })
		.trim()
		.min(1, { error: `${name} is required.` });

const envSchema = z.object({
	WAITLIST_GOOGLE_CLIENT_EMAIL: required('WAITLIST_GOOGLE_CLIENT_EMAIL'),
	WAITLIST_GOOGLE_PRIVATE_KEY: required('WAITLIST_GOOGLE_PRIVATE_KEY'),
	WAITLIST_SHEET_NAME: z.string().trim().optional(),
	WAITLIST_SPREADSHEET_ID: required('WAITLIST_SPREADSHEET_ID'),
});

/**
 * Parses the configuration, or fails with `invalid_configuration`.
 *
 * @param source - The environment, `process.env` by default.
 */
export function sheetsConfigFromEnv(source: Readonly<Record<string, string | undefined>> = process.env): WaitlistResult<SheetsConfig> {
	const parsed = envSchema.safeParse(source);
	if (!parsed.success) return failure('invalid_configuration', `Invalid waitlist environment:\n${z.prettifyError(parsed.error)}`, parsed.error);
	return success({
		clientEmail: parsed.data.WAITLIST_GOOGLE_CLIENT_EMAIL,
		privateKey: parsed.data.WAITLIST_GOOGLE_PRIVATE_KEY.replaceAll('\\n', '\n'),
		sheetName: parsed.data.WAITLIST_SHEET_NAME || 'Waitlist',
		spreadsheetId: parsed.data.WAITLIST_SPREADSHEET_ID,
	});
}
