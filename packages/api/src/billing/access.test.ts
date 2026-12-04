import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import { BillingError, type BillingResult } from '@templr/billing/errors';
import { type CurrentUserResult, requireAccess } from './access';

const USER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';

const signedIn = (): Promise<CurrentUserResult> => Promise.resolve({ data: USER, ok: true });

function access(result: BillingResult<boolean>) {
	const asked: string[] = [];
	return {
		asked,
		hasAccess: (userId: string) => {
			asked.push(userId);
			return Promise.resolve(result);
		},
	};
}

describe('requireAccess', () => {
	test('passes the user through when they have access', async () => {
		const check = access({ data: true, ok: true });
		expect(await requireAccess(signedIn, check.hasAccess)()).toEqual({ data: USER, ok: true });
		expect(check.asked).toEqual([USER]);
	});

	test('answers forbidden without access', async () => {
		const result = await requireAccess(signedIn, access({ data: false, ok: true }).hasAccess)();
		expect(result.ok ? null : result.error.code).toBe('forbidden');
	});

	test('answers database_error when the access cannot be checked', async () => {
		const result = await requireAccess(signedIn, access({ error: new BillingError('database_error', 'down'), ok: false }).hasAccess)();
		expect(result.ok ? null : result.error.code).toBe('database_error');
	});

	test('keeps the session error without checking access', async () => {
		const check = access({ data: true, ok: true });
		const result = await requireAccess(() => Promise.resolve({ error: new AuthError('unauthorized', 'No session.'), ok: false }), check.hasAccess)();
		expect(result.ok ? null : result.error.code).toBe('unauthorized');
		expect(check.asked).toEqual([]);
	});
});
