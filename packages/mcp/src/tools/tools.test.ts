import { describe, expect, test } from 'bun:test';
import type { CallToolResult } from '@modelcontextprotocol/server';
import { FOLDER_ID, fakeData, memoryReader, OTHER_WORKSPACE_ID, READ_ACCESS, type ReadLog, WORKSPACE_ID } from '../test-support';
import { listAssets, listAssetsInputSchema, MAX_ASSETS_PER_CALL } from './assets';
import { getWorkspaceContext } from './context';
import type { McpReader } from './reader';
import { SERVER_ERROR_MESSAGE } from './results';
import { getTemplate, listTemplates, listTemplatesInputSchema } from './templates';

/** The JSON of the first content block, which every tool answers with. */
function json(result: CallToolResult) {
	const [first] = result.content;
	if (first?.type !== 'text') throw new Error('The result does not start with text.');
	return JSON.parse(first.text);
}

function setup() {
	const data = fakeData();
	const log: ReadLog = [];
	return { data, log, reader: memoryReader(data, log) };
}

describe('get_workspace_context', () => {
	test('returns the brand kits, sections, components and folders of the caller workspace only', async () => {
		const { data, log, reader } = setup();

		const context = json(await getWorkspaceContext(reader, READ_ACCESS));

		expect(context.access).toBe('read');
		expect(context.brandKits).toEqual([{ id: data.brandKits[0]?.id, isDefault: true, name: 'Acme', settings: JSON.parse(JSON.stringify(data.brandKits[0]?.settings)) }]);
		expect(context.components).toEqual([{ id: data.components[0]?.id, name: 'Header' }]);
		expect(context.assetFolders).toEqual([{ assetCount: 1, id: FOLDER_ID, name: 'Summer' }]);
		expect(new Set(log)).toEqual(new Set([WORKSPACE_ID]));
	});

	test('describes every section with the JSON Schema of its slots', async () => {
		const context = json(await getWorkspaceContext(setup().reader, READ_ACCESS));

		expect(context.sections.map((section: { key: string }) => section.key)).toEqual(['hero', 'callToAction', 'productGrid', 'testimonial', 'legalFooter']);
		const [hero] = context.sections;
		expect(hero.description).toBeString();
		expect(hero.slots).toMatchObject({ type: 'object' });
		expect(Object.keys(hero.slots.properties)).toContain('title');
	});

	test('hides the message of server failures', async () => {
		const { reader } = setup();
		const failing: McpReader = { ...reader, brandKits: () => Promise.resolve({ error: { code: 'database_error', message: 'connection refused at 10.0.0.1' }, ok: false }) };

		const result = await getWorkspaceContext(failing, READ_ACCESS);

		expect(result.isError).toBeTrue();
		expect(json(result)).toEqual({ error: { code: 'database_error', message: SERVER_ERROR_MESSAGE } });
	});
});

describe('list_assets', () => {
	test('lists the images of a folder with a preview the model can see', async () => {
		const { data, reader } = setup();
		const [beach] = data.assets;

		const result = await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({ folder: FOLDER_ID }));

		expect(json(result).items).toEqual([
			{ description: 'A photo of beach', folderId: FOLDER_ID, height: 300, id: beach?.id, name: 'beach.png', preview: true, url: 'https://cdn.example.com/beach.png', width: 600 },
		]);
		expect(result.content.slice(1)).toEqual([
			{ text: `Preview of ${beach?.id}`, type: 'text' },
			{ data: Buffer.from(`preview of ${beach?.id}`).toString('base64'), mimeType: 'image/webp', type: 'image' },
		]);
	});

	test('lists the root, searches, and never shows images of other workspaces', async () => {
		const { log, reader } = setup();

		const root = json(await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({ folder: 'root' })));
		const searched = json(await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({ search: 'beach' })));
		const all = json(await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({})));

		expect(root.items.map((item: { name: string }) => item.name)).toEqual(['logo.png']);
		expect(searched.items.map((item: { name: string }) => item.name)).toEqual(['beach.png']);
		expect(all.items.map((item: { name: string }) => item.name)).toEqual(['beach.png', 'logo.png']);
		expect(new Set(log)).toEqual(new Set([WORKSPACE_ID]));
	});

	test('caps the images per call', () => {
		expect(listAssetsInputSchema.parse({}).limit).toBe(MAX_ASSETS_PER_CALL);
		expect(listAssetsInputSchema.safeParse({ limit: MAX_ASSETS_PER_CALL + 1 }).success).toBeFalse();
	});

	test('lists an image whose preview fails without its preview', async () => {
		const data = fakeData();
		const [, logo] = data.assets;
		const reader = memoryReader(data, [], new Set([logo?.id ?? '']));

		const result = await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({ folder: 'root' }));

		expect(json(result).items[0].preview).toBeFalse();
		expect(result.content).toHaveLength(1);
	});

	test('returns not_found for folders of other workspaces and rejects malformed cursors', async () => {
		const { reader } = setup();

		const foreign = await listAssets(reader, { ...READ_ACCESS, workspaceId: OTHER_WORKSPACE_ID }, listAssetsInputSchema.parse({ folder: FOLDER_ID }));
		const badCursor = await listAssets(reader, READ_ACCESS, listAssetsInputSchema.parse({ cursor: 'nope' }));

		expect(json(foreign).error.code).toBe('not_found');
		expect(json(badCursor).error.code).toBe('invalid_input');
	});
});

describe('list_templates and get_template', () => {
	test('lists the templates of the caller workspace without their documents', async () => {
		const { data, reader } = setup();

		const listed = json(await listTemplates(reader, READ_ACCESS, listTemplatesInputSchema.parse({})));

		expect(listed).toEqual({ items: [{ createdAt: '2026-12-01T12:00:00.000Z', id: data.templates[0]?.id, name: 'Welcome', updatedAt: '2026-12-01T12:00:00.000Z' }], nextCursor: null, total: 1 });
	});

	test('reads a template with its document, and not_found for other workspaces', async () => {
		const { data, reader } = setup();
		const [welcome, other] = data.templates;

		const read = json(await getTemplate(reader, READ_ACCESS, { templateId: welcome?.id ?? '' }));
		const foreign = await getTemplate(reader, READ_ACCESS, { templateId: other?.id ?? '' });

		expect(read).toMatchObject({ brandKitId: null, document: JSON.parse(JSON.stringify(welcome?.document)), id: welcome?.id, name: 'Welcome' });
		expect(foreign.isError).toBeTrue();
		expect(json(foreign)).toEqual({ error: { code: 'not_found', message: 'Template not found.' } });
	});
});
