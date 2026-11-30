import { describe, expect, mock, test } from 'bun:test';
import { apiKeyActor, MAX_METADATA_TEXT_LENGTH, sanitizeMetadata, userActor } from './schemas';

// `record.ts` imports the database client, which needs the environment; only the row mapping is tested here.
mock.module('@templr/database', () => ({ db: {} }));

const { toAuditRow } = await import('./record');

describe('sanitizeMetadata', () => {
	test('drops every detail whose key may name a secret', () => {
		expect(
			sanitizeMetadata({
				apiKey: 'tpl_secret',
				authorization: 'Bearer abc',
				cookie: 'session=abc',
				key: 'tpl_secret',
				name: 'Production',
				otpCode: '123456',
				password: 'hunter2',
				scope: 'write',
				secretAccessKey: 'aws',
				token: 'tok',
			})
		).toEqual({ name: 'Production', scope: 'write' });
	});

	test('shortens long text and keeps numbers, flags and null', () => {
		const details = sanitizeMetadata({ enabled: true, from: null, name: 'x'.repeat(500), version: 3 });
		expect(details).toEqual({ enabled: true, from: null, name: 'x'.repeat(MAX_METADATA_TEXT_LENGTH), version: 3 });
	});
});

describe('toAuditRow', () => {
	test('records the actor, the action, its resource type and safe details', () => {
		expect(toAuditRow({ action: 'template.published', actor: userActor('u1'), metadata: { token: 't', version: 2 }, resourceId: 't1', workspaceId: 'w1' })).toEqual({
			action: 'template.published',
			actorId: 'u1',
			actorType: 'user',
			metadata: { version: 2 },
			resourceId: 't1',
			resourceType: 'template',
			workspaceId: 'w1',
		});
	});

	test('records API keys by id', () => {
		expect(toAuditRow({ action: 'asset.uploaded', actor: apiKeyActor('k1'), resourceId: 'a1', workspaceId: 'w1' })).toMatchObject({
			actorId: 'k1',
			actorType: 'api_key',
			metadata: {},
			resourceType: 'asset',
		});
	});
});
