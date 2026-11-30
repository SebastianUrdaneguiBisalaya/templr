import { describe, expect, test } from 'bun:test';
import { DISABLED_AUTH_PATHS } from './disabled-paths';

describe('DISABLED_AUTH_PATHS', () => {
	test('turns off every API key client endpoint that manages keys', () => {
		expect([...DISABLED_AUTH_PATHS].sort()).toEqual(['/api-key/create', '/api-key/delete', '/api-key/list', '/api-key/update']);
	});

	test('keeps verification available to the server', () => {
		expect(DISABLED_AUTH_PATHS).not.toContain('/api-key/verify');
	});
});
