import { describe, expect, test } from 'bun:test';
import { BillingError } from '@templr/billing/errors';
import { quotaErrorResponse, statusOf } from './responses';

describe('quotaErrorResponse', () => {
	test('answers 402 quota_exceeded with the plan limit', async () => {
		const response = quotaErrorResponse(new BillingError('quota_exceeded', 'The plan allows 2147483648 bytes of image storage.'));
		expect(response.status).toBe(402);
		expect(statusOf('quota_exceeded')).toBe(402);
		expect(await response.json()).toEqual({ error: { code: 'quota_exceeded', issues: [], message: 'The plan allows 2147483648 bytes of image storage.' } });
	});

	test('answers 500 without details when the usage could not be read', async () => {
		const response = quotaErrorResponse(new BillingError('database_error', 'select failed: connection refused'));
		expect(response.status).toBe(500);
		expect(JSON.stringify(await response.json())).not.toContain('connection refused');
	});
});
