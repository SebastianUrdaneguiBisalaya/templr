import { describe, expect, test } from 'bun:test';
import { APIError } from 'better-auth/api';
import { fromApiError } from './errors';

describe('fromApiError', () => {
	test('keeps the category and message of Better Auth errors', () => {
		const lastOwner = fromApiError(new APIError('BAD_REQUEST', { message: 'You cannot leave the organization as the only owner' }), 'fallback');
		expect(lastOwner.error.code).toBe('validation_error');
		expect(lastOwner.error.message).toBe('You cannot leave the organization as the only owner');

		expect(fromApiError(new APIError('FORBIDDEN', { message: 'You are not allowed to update this member' }), 'fallback').error.code).toBe('forbidden');
		expect(fromApiError(new APIError('NOT_FOUND', { message: 'Invitation not found' }), 'fallback').error.code).toBe('not_found');
		expect(fromApiError(new APIError('UNAUTHORIZED'), 'fallback').error.code).toBe('unauthorized');
	});

	test('reports anything else as a database_error with the fallback message', () => {
		const failed = fromApiError(new Error('connection refused'), 'Could not list the members.');
		expect(failed.error.code).toBe('database_error');
		expect(failed.error.message).toBe('Could not list the members.');
		expect(fromApiError(new APIError('INTERNAL_SERVER_ERROR'), 'fallback').error.code).toBe('database_error');
	});
});
