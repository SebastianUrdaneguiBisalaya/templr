import { describe, expect, mock, test } from 'bun:test';
import { pageQuerySchema } from '@templr/database/pagination';
import { failure, success, TemplatesError } from '../errors';
import type { Template } from '../manage/schemas';

const template: Template = {
	createdAt: new Date('2026-11-30T00:00:00Z'),
	document: {
		content: [
			{
				content: [
					{ text: 'Hi ', type: 'text' },
					{ attrs: { fallback: 'friend', key: 'name' }, type: 'variable' },
				],
				type: 'paragraph',
			},
		],
		type: 'doc',
	},
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	name: 'Welcome',
	updatedAt: new Date('2026-11-30T00:00:00Z'),
	workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
};

// The stored template is read through `getTemplate`, which needs the database; tests replace it.
const read = async (workspaceId: string, templateId: string) =>
	workspaceId === template.workspaceId && templateId === template.id ? success(template) : failure(new TemplatesError('not_found', 'Template not found.'));
const unused = () => Promise.resolve(failure(new TemplatesError('database_error', 'Not available in tests.')));
// Bun module mocks are shared by every test file, so the mock lists every export of the module.
mock.module('../manage/manage', () => ({
	createTemplate: unused,
	deleteTemplate: unused,
	getTemplate: (_userId: string, workspaceId: string, templateId: string) => read(workspaceId, templateId),
	listTemplates: unused,
	readTemplate: read,
	readTemplates: unused,
	templateListQuerySchema: pageQuerySchema,
	updateTemplate: unused,
}));

const { renderStoredTemplate, renderWorkspaceTemplate } = await import('./stored');

describe('renderWorkspaceTemplate', () => {
	test('renders the stored template with the given values', async () => {
		const result = await renderWorkspaceTemplate('user', template.workspaceId, template.id, { name: 'Jane' });
		expect(result.data?.text).toContain('Hi Jane');
		expect(result.data?.html).toStartWith('<!DOCTYPE html');
	});

	test('uses the fallback when a value is missing', async () => {
		const result = await renderWorkspaceTemplate('user', template.workspaceId, template.id);
		expect(result.data?.text).toContain('Hi friend');
	});

	test('returns not_found for a template of another workspace', async () => {
		const result = await renderWorkspaceTemplate('user', '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a', template.id);
		expect(result.error?.code).toBe('not_found');
	});
});

describe('renderStoredTemplate', () => {
	test('renders a template of the authorized workspace', async () => {
		const result = await renderStoredTemplate(template.workspaceId, template.id, { name: 'Jane' });
		expect(result.data?.text).toContain('Hi Jane');
	});

	test('returns not_found for a template of another workspace', async () => {
		const result = await renderStoredTemplate('9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a', template.id);
		expect(result.error?.code).toBe('not_found');
	});
});
