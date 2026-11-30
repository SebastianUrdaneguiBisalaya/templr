import { describe, expect, test } from 'bun:test';
import { readLoggingConfig } from './env';
import { createLogger } from './logger';
import { formatLine } from './pretty';
import { REDACTED } from './redact';

/** A logger that keeps its output in memory. */
function capture(format: 'json' | 'pretty' = 'json', level: 'info' | 'warn' = 'info') {
	const lines: string[] = [];
	const logger = createLogger({ destination: { write: chunk => lines.push(...chunk.split('\n').filter(Boolean)) }, format, level });
	return { lines, logger };
}

describe('redaction', () => {
	test('never writes secrets at the top level, one level deep or in headers', () => {
		const { lines, logger } = capture();
		logger.info(
			{
				apiKey: 'tpl_top_secret',
				headers: { authorization: 'Bearer abc', cookie: 'session=abc', 'x-api-key': 'tpl_header_secret' },
				otp: '123456',
				request: { headers: { cookie: 'session=nested' }, password: 'hunter2' },
				user: { token: 'tok_secret' },
				workspaceId: 'w1',
			},
			'signed in'
		);

		const [line = ''] = lines;
		for (const secret of ['tpl_top_secret', 'Bearer abc', 'session=abc', 'tpl_header_secret', '123456', 'session=nested', 'hunter2', 'tok_secret']) {
			expect(line).not.toContain(secret);
		}
		expect(line).toContain(REDACTED);
		expect(line).toContain('"workspaceId":"w1"');
	});
});

describe('createLogger', () => {
	test('writes JSON lines with the level, time and message', () => {
		const { lines, logger } = capture();
		logger.child({ module: 'api' }).info({ status: 200 }, 'request');

		expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({ level: 30, module: 'api', msg: 'request', status: 200 });
	});

	test('skips lines below the configured level', () => {
		const { lines, logger } = capture('json', 'warn');
		logger.info('hidden');
		logger.warn('shown');

		expect(lines).toHaveLength(1);
	});

	test('writes readable lines in the pretty format', () => {
		const { lines, logger } = capture('pretty');
		logger.child({ module: 'api' }).info({ status: 200 }, 'request');

		expect(lines[0]).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3} INFO {2}\[api\] request status=200$/);
	});
});

describe('formatLine', () => {
	test('returns lines that are not JSON unchanged', () => {
		expect(formatLine('plain text')).toBe('plain text');
	});
});

describe('readLoggingConfig', () => {
	test('defaults to info and the readable format outside production', () => {
		expect(readLoggingConfig({})).toEqual({ format: 'pretty', level: 'info' });
	});

	test('writes JSON in production and reads LOG_LEVEL', () => {
		expect(readLoggingConfig({ LOG_LEVEL: 'DEBUG', NODE_ENV: 'production' })).toEqual({ format: 'json', level: 'debug' });
	});

	test('rejects an unknown LOG_LEVEL', () => {
		expect(() => readLoggingConfig({ LOG_LEVEL: 'verbose' })).toThrow('LOG_LEVEL must be one of');
	});
});
