import { describe, expect, test } from 'bun:test';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { FOLDER_ID, fakeData, memoryReader, memoryWriter, OTHER_WORKSPACE_ID, READ_ACCESS, WORKSPACE_ID, WRITE_ACCESS } from '../test-support';
import { previewTemplate } from './preview';
import { READ_ONLY_MESSAGE, VIEWER_MESSAGE } from './write-access';
import { describeAssets, uploadAsset } from './write-assets';
import { createTemplate, createTemplateInputSchema, updateTemplate, updateTemplateInputSchema } from './write-templates';

function text(result: CallToolResult) {
	const [first] = result.content;
	if (first?.type !== 'text') throw new Error('The result does not start with text.');
	return first.text;
}

const json = (result: CallToolResult) => JSON.parse(text(result));

function setup() {
	const data = fakeData();
	const written = memoryWriter(data);
	return { data, ...written };
}

const hero = { content: { text: 'New colors.', title: 'Spring is here' }, key: 'hero' };
const VIEWER: McpAccess = { access: 'read', clientId: 'client', keyId: null, method: 'oauth', roles: ['viewer'], userId: 'user-1', workspaceId: WORKSPACE_ID };

describe('write access', () => {
	test('every write tool refuses read-only connections and viewers, writing nothing', async () => {
		const { data, log, writer } = setup();
		const templateId = data.templates[0]?.id ?? '';
		const assetId = data.assets[0]?.id ?? '';
		const calls = (access: McpAccess) => [
			createTemplate(writer, access, createTemplateInputSchema.parse({ name: 'New', sections: [hero] })),
			updateTemplate(writer, access, updateTemplateInputSchema.parse({ name: 'New', templateId })),
			uploadAsset(writer, access, { url: 'https://example.com/a.png' }),
			describeAssets(writer, access, { assets: [{ description: 'A beach', id: assetId }] }),
		];

		for (const result of await Promise.all(calls(READ_ACCESS))) expect(json(result).error).toEqual({ code: 'forbidden', message: READ_ONLY_MESSAGE });
		for (const result of await Promise.all(calls(VIEWER))) expect(json(result).error).toEqual({ code: 'forbidden', message: VIEWER_MESSAGE });
		expect(log).toEqual([]);
	});
});

describe('create_template', () => {
	test('creates a draft from sections and returns the editor link, recorded as the API key', async () => {
		const { data, log, writer } = setup();

		const result = json(await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ name: 'Spring', sections: [hero] })));

		const created = data.templates.at(-1);
		expect(result).toEqual({ editorUrl: `https://app.example.com/templates/${created?.id}`, id: created?.id, name: 'Spring' });
		expect(created?.workspaceId).toBe(WORKSPACE_ID);
		expect(JSON.stringify(created?.document)).toContain('Spring is here');
		expect(log).toEqual([{ actor: { id: 'key-1', type: 'api_key' }, workspaceId: WORKSPACE_ID }]);
	});

	test('turns the variables written as text into variables, in sections and in documents', async () => {
		const { data, writer } = setup();
		const document = { content: [{ content: [{ text: 'Code: {{ verification_code }}', type: 'text' }], type: 'paragraph' }], type: 'doc' };

		await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ name: 'Sections', sections: [{ content: { text: 'Hi {{ first_name }}', title: 'Welcome' }, key: 'hero' }] }));
		const fromSections = JSON.stringify(data.templates.at(-1)?.document);
		await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ document, name: 'Document' }));
		const fromDocument = JSON.stringify(data.templates.at(-1)?.document);

		expect(fromSections).toContain('"type":"variable"');
		expect(fromSections).toContain('"key":"first_name"');
		expect(fromDocument).toContain('"key":"verification_code"');
		expect(fromDocument).not.toContain('{{');
	});

	test('returns the problems of invalid sections and documents', async () => {
		const { log, writer } = setup();

		const sections = json(await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ name: 'Bad', sections: [hero, { content: {}, key: 'hero' }] })));
		const document = json(await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ document: { content: [{ type: 'nope' }], type: 'doc' }, name: 'Bad' })));

		expect(sections.error.code).toBe('invalid_input');
		expect(sections.error.issues.some((issue: string) => issue.startsWith('sections.1.content.title'))).toBeTrue();
		expect(document.error.code).toBe('invalid_document');
		expect(document.error.issues.length).toBeGreaterThan(0);
		expect(log).toEqual([]);
	});

	test('needs exactly one of sections and document', async () => {
		const { writer } = setup();

		const none = json(await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ name: 'Empty' })));
		const both = json(await createTemplate(writer, WRITE_ACCESS, createTemplateInputSchema.parse({ document: { type: 'doc' }, name: 'Both', sections: [hero] })));

		expect(none.error.code).toBe('invalid_input');
		expect(both.error.code).toBe('invalid_input');
	});
});

describe('update_template and preview_template', () => {
	test('changes only what is given, and not_found for other workspaces', async () => {
		const { data, writer } = setup();
		const [welcome, other] = data.templates;

		const renamed = json(await updateTemplate(writer, WRITE_ACCESS, updateTemplateInputSchema.parse({ name: 'Hello', templateId: welcome?.id })));
		const foreign = json(await updateTemplate(writer, WRITE_ACCESS, updateTemplateInputSchema.parse({ name: 'Hello', templateId: other?.id })));

		expect(renamed.name).toBe('Hello');
		expect(data.templates[0]?.document).toEqual(welcome?.document);
		expect(foreign.error.code).toBe('not_found');
	});

	test('previews the HTML with read access, never of other workspaces', async () => {
		const { data } = setup();
		const [welcome] = data.templates;
		const reader = memoryReader(data);

		const html = await previewTemplate(reader, READ_ACCESS, { templateId: welcome?.id ?? '', values: { name: 'Jane' } });
		const foreign = await previewTemplate(reader, { ...READ_ACCESS, workspaceId: OTHER_WORKSPACE_ID }, { templateId: welcome?.id ?? '' });

		expect(text(html)).toBe('<h1>Welcome Jane</h1>');
		expect(json(foreign).error.code).toBe('not_found');
	});
});

describe('upload_asset and describe_assets', () => {
	test('uploads into a folder, and stores nothing over the storage quota', async () => {
		const { data, writer } = setup();

		const uploaded = json(await uploadAsset(writer, WRITE_ACCESS, { folderId: FOLDER_ID, url: 'https://example.com/sun.png' }));
		const count = data.assets.length;
		const full = json(await uploadAsset(memoryWriter(data, { full: true }).writer, WRITE_ACCESS, { url: 'https://example.com/sun.png' }));

		expect(uploaded).toMatchObject({ folderId: FOLDER_ID, url: 'https://cdn.example.com/uploaded.png' });
		expect(full.error.code).toBe('quota_exceeded');
		expect(data.assets).toHaveLength(count);
	});

	test('describes what it can and lists the rest as failed', async () => {
		const { data, writer } = setup();
		const [beach, , secret] = data.assets;
		const describeAll = (ids: string[]) => describeAssets(writer, WRITE_ACCESS, { assets: ids.map(id => ({ description: 'A beach', id })) });

		const mixed = await describeAll([beach?.id ?? '', secret?.id ?? '']);
		const none = await describeAll([secret?.id ?? '']);

		expect(json(mixed)).toEqual({ failed: [{ error: 'not_found', id: secret?.id }], updated: [beach?.id] });
		expect(data.assets[0]?.description).toBe('A beach');
		expect(none.isError).toBeTrue();
	});
});
