import { beforeEach, describe, expect, test } from 'bun:test';
import type { AuditEventInput } from '@templr/audit/events';
import type { TemplateDocument } from '@templr/render/document';
import { failure, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';
import { type DraftChange, type StoredDraft, templateVariableService } from './service';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const TEMPLATE_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';
const ACTOR = { id: 'key-1', type: 'api_key' } as const;

const greeting = (key: string, fallback: string | null): TemplateDocument => ({ content: [{ content: [{ attrs: { fallback, key }, type: 'variable' }], type: 'paragraph' }], type: 'doc' });

/** The draft held in memory; `undefined` when the template is missing or in another workspace. */
let stored: StoredDraft | undefined;
/** The published version, which the service must never change. */
const published = greeting('name', 'friend');
const events: AuditEventInput[] = [];
let writes = 0;

// The real `changeDraft` runs a transaction in PostgreSQL; tests change the draft in memory the same way.
const service = templateVariableService({
	changeDraft: <T>(_workspaceId: string, _templateId: string, change: (draft: StoredDraft) => TemplatesResult<DraftChange<T>>): Promise<TemplatesResult<T>> => {
		if (stored === undefined) return Promise.resolve(failure(new TemplatesError('not_found', 'Template not found.')));
		const next = change(stored);
		if (!next.ok) return Promise.resolve(next);
		stored = { ...stored, document: next.data.document };
		writes += 1;
		return Promise.resolve({ data: next.data.result, ok: true });
	},
	record: event => {
		events.push(event);
		return Promise.resolve();
	},
});

beforeEach(() => {
	stored = { document: greeting('name', 'there'), name: 'Welcome' };
	events.length = 0;
	writes = 0;
});

describe('templateVariableService.update', () => {
	test('saves the changed draft and returns the variable', async () => {
		const updated = await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { fallback: 'pal', key: 'first_name' }, ACTOR);

		expect(updated).toEqual({ data: { fallback: 'pal', key: 'first_name' }, ok: true });
		expect(stored?.document).toEqual(greeting('first_name', 'pal'));
	});

	test('does not change the published version', async () => {
		await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { key: 'first_name' }, ACTOR);
		expect(published).toEqual(greeting('name', 'friend'));
	});

	test('records template.updated in the audit log with the actor', async () => {
		await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { key: 'first_name' }, ACTOR);

		expect(events).toEqual([
			{
				action: 'template.updated',
				actor: ACTOR,
				metadata: { documentChanged: true, fallbackChanged: false, name: 'Welcome', renamedTo: 'first_name', variable: 'name' },
				resourceId: TEMPLATE_ID,
				workspaceId: WORKSPACE_ID,
			},
		]);
	});

	test('records a fallback change without a rename', async () => {
		await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { fallback: null }, ACTOR);
		expect(events[0]?.metadata).toMatchObject({ fallbackChanged: true, renamedTo: null, variable: 'name' });
	});

	test('returns not_found for a missing template, without saving or recording', async () => {
		stored = undefined;
		const updated = await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { key: 'first_name' }, ACTOR);

		expect(!updated.ok && updated.error.code).toBe('not_found');
		expect(writes).toBe(0);
		expect(events).toEqual([]);
	});

	test('returns the change errors without saving or recording', async () => {
		const variables = [
			{ attrs: { fallback: null, key: 'name' }, type: 'variable' },
			{ attrs: { fallback: null, key: 'plan' }, type: 'variable' },
		];
		stored = { document: { content: [{ content: variables, type: 'paragraph' }], type: 'doc' }, name: 'Welcome' };
		const codes = [
			await service.update(WORKSPACE_ID, TEMPLATE_ID, 'missing', { key: 'other' }, ACTOR),
			await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { key: '1name' }, ACTOR),
			await service.update(WORKSPACE_ID, TEMPLATE_ID, 'name', { key: 'plan' }, ACTOR),
		].map(updated => !updated.ok && updated.error.code);

		expect(codes).toEqual(['not_found', 'invalid_input', 'conflict']);
		expect(writes).toBe(0);
		expect(events).toEqual([]);
	});
});
