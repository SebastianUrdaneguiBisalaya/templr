import { describe, expect, mock, test } from 'bun:test';
import { pageQuerySchema } from '@templr/database/pagination';
import { failure, success, TemplatesError } from '../errors';
import type { Template } from '../manage/schemas';
import type { TemplateVersion } from '../versions/schemas';

const template: Template = {
	brandKitId: null,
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

// The stored template and its versions are read from the database; tests replace the reads.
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

/** The published version says "Hello"; the draft above says "Hi", so tests can tell which one rendered. */
const version: TemplateVersion = {
	document: {
		content: [
			{
				content: [
					{ text: 'Hello ', type: 'text' },
					{ attrs: { fallback: 'friend', key: 'name' }, type: 'variable' },
				],
				type: 'paragraph',
			},
		],
		type: 'doc',
	},
	id: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
	name: 'Welcome',
	publishedAt: new Date('2026-11-30T00:00:00Z'),
	templateId: template.id,
	version: 1,
	workspaceId: template.workspaceId,
};
const readPublished = async (workspaceId: string, templateId: string) =>
	workspaceId === version.workspaceId && templateId === version.templateId ? success(version) : failure(new TemplatesError('not_found', 'Template not found or not published.'));
const getVersion = async (_userId: string, workspaceId: string, templateId: string, number: number | string) =>
	(await readPublished(workspaceId, templateId)).ok && String(number) === String(version.version) ? success(version) : failure(new TemplatesError('not_found', 'Template version not found.'));
mock.module('../versions/versions', () => ({
	getTemplateVersion: getVersion,
	listTemplateVersions: unused,
	publishTemplate: unused,
	readPublishedTemplates: unused,
	readPublishedVersion: readPublished,
}));

// The brand kit is read from the database; tests render with an empty brand.
const emptyBrand = async () => success({ socialLinks: [], tokens: {}, variables: {} });
mock.module('./brand', () => ({ brandOf: emptyBrand, brandOfTemplate: emptyBrand }));

const { renderDraftTemplate, renderPublishedTemplate, renderWorkspaceTemplate, renderWorkspaceTemplateVersion } = await import('./stored');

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

describe('renderDraftTemplate', () => {
	test('renders the draft of a template of the authorized workspace', async () => {
		const result = await renderDraftTemplate(template.workspaceId, template.id, { name: 'Jane' });
		expect(result.data?.text).toContain('Hi Jane');
	});

	test('returns not_found for a template of another workspace', async () => {
		const result = await renderDraftTemplate('9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a', template.id);
		expect(result.error?.code).toBe('not_found');
	});
});

describe('renderPublishedTemplate', () => {
	test('renders the latest published version, not the draft', async () => {
		const result = await renderPublishedTemplate(template.workspaceId, template.id, { name: 'Jane' });
		expect(result.data?.text).toContain('Hello Jane');
		expect(result.data?.text).not.toContain('Hi Jane');
	});

	test('returns not_found for a template that was never published', async () => {
		const result = await renderPublishedTemplate(template.workspaceId, '1f2e3d4c-5b6a-4978-8a6b-5c4d3e2f1a0b');
		expect(result.error?.code).toBe('not_found');
	});
});

describe('renderWorkspaceTemplateVersion', () => {
	test('renders the requested version, not the draft', async () => {
		const result = await renderWorkspaceTemplateVersion('user', template.workspaceId, template.id, '1', { name: 'Jane' });
		expect(result.data?.text).toContain('Hello Jane');
	});

	test('returns not_found for a version that does not exist', async () => {
		const result = await renderWorkspaceTemplateVersion('user', template.workspaceId, template.id, 2);
		expect(result.error?.code).toBe('not_found');
	});
});
