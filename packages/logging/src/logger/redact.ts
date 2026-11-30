/**
 * Fields that are never written to the logs: API keys, OTP codes, passwords,
 * tokens, secrets, cookies and authorization headers. They are replaced with
 * {@link REDACTED}, at the top level and one level deep (e.g. `user.password`).
 *
 * @module
 */

/** The value written in place of a redacted field. */
export const REDACTED = '[redacted]';

/** Field names that hold secrets wherever they appear. */
const SECRET_FIELDS = ['apiKey', 'authorization', 'cookie', 'otp', 'password', 'secret', 'token', '"x-api-key"', '"set-cookie"'] as const;

/** Header names that hold secrets, in a `headers` object. */
const SECRET_HEADERS = ['authorization', 'cookie', '"set-cookie"', '"x-api-key"'] as const;

function fieldPath(parent: string, field: string): string {
	return field.startsWith('"') ? `${parent}[${field}]` : `${parent}.${field}`;
}

/** The redaction paths, in Pino's syntax. */
export const REDACT_PATHS: readonly string[] = [
	...SECRET_FIELDS.map(field => (field.startsWith('"') ? `[${field}]` : field)),
	...SECRET_FIELDS.map(field => fieldPath('*', field)),
	...SECRET_HEADERS.map(header => fieldPath('headers', header)),
	...SECRET_HEADERS.map(header => fieldPath('*.headers', header)),
];
