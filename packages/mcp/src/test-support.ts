/**
 * Fake data for the tests: two workspaces and an in-memory {@link McpReader}
 * that filters every read by workspace, like the real one.
 *
 * @module
 */

import type { Asset, AssetFolder } from '@templr/assets';
import type { AuditActor } from '@templr/audit';
import type { McpAccess } from '@templr/auth';
import type { BrandKit } from '@templr/brand-kits';
import { DEFAULT_BRAND_KIT_SETTINGS } from '@templr/brand-kits/schemas';
import type { ComponentSummary } from '@templr/components';
import { validateTemplateDocument } from '@templr/render/model';
import type { Template } from '@templr/templates';
import { BLANK_TEMPLATE_DOCUMENT } from '@templr/templates/schemas';
import type { McpReader, ReadResult } from './tools/reader';
import type { McpWriter } from './tools/writer';

export const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
export const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
export const FOLDER_ID = '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d';
const DATE = new Date('2026-12-01T12:00:00Z');

/** An API key with `read` access to {@link WORKSPACE_ID}. */
export const READ_ACCESS: McpAccess = { access: 'read', clientId: null, keyId: 'key-1', method: 'api_key', roles: null, userId: null, workspaceId: WORKSPACE_ID };

const ok = <T>(data: T): Promise<ReadResult<T>> => Promise.resolve({ data, ok: true });
const notFound = <T>(message: string): Promise<ReadResult<T>> => Promise.resolve({ error: { code: 'not_found', message }, ok: false });

const brandKit = (workspaceId: string, name: string, isDefault: boolean): BrandKit => ({
	createdAt: DATE,
	id: crypto.randomUUID(),
	isDefault,
	name,
	settings: DEFAULT_BRAND_KIT_SETTINGS,
	updatedAt: DATE,
	workspaceId,
});

const asset = (workspaceId: string, name: string, folderId: string | null): Asset => ({
	contentType: 'image/png',
	createdAt: DATE,
	description: `A photo of ${name}`,
	folderId,
	height: 300,
	id: crypto.randomUUID(),
	name: `${name}.png`,
	previewUrl: `https://cdn.example.com/${name}.preview.webp`,
	sizeBytes: 1024,
	url: `https://cdn.example.com/${name}.png`,
	width: 600,
	workspaceId,
});

/** The fake data, in both workspaces. */
export function fakeData() {
	const assets = [asset(WORKSPACE_ID, 'beach', FOLDER_ID), asset(WORKSPACE_ID, 'logo', null), asset(OTHER_WORKSPACE_ID, 'secret', null)];
	const folders: AssetFolder[] = [{ assetCount: 1, createdAt: DATE, id: FOLDER_ID, name: 'Summer', updatedAt: DATE, workspaceId: WORKSPACE_ID }];
	const brandKits = [brandKit(WORKSPACE_ID, 'Acme', true), brandKit(OTHER_WORKSPACE_ID, 'Other', true)];
	const components: ComponentSummary[] = [{ createdAt: DATE, id: crypto.randomUUID(), name: 'Header', updatedAt: DATE, workspaceId: WORKSPACE_ID }];
	const templates: Template[] = [
		{ brandKitId: null, createdAt: DATE, document: BLANK_TEMPLATE_DOCUMENT, id: crypto.randomUUID(), name: 'Welcome', updatedAt: DATE, workspaceId: WORKSPACE_ID },
		{ brandKitId: null, createdAt: DATE, document: BLANK_TEMPLATE_DOCUMENT, id: crypto.randomUUID(), name: 'Private', updatedAt: DATE, workspaceId: OTHER_WORKSPACE_ID },
	];
	return { assets, brandKits, components, folders, templates };
}

/** The workspaces each read was called with, to check they are always the caller's. */
export type ReadLog = string[];

/**
 * An in-memory reader over {@link fakeData}, filtered by workspace.
 *
 * @param data - The data to read.
 * @param log - Collects the workspace of every read.
 * @param failingPreviews - Ids of the images whose preview cannot be read.
 */
export function memoryReader(data: ReturnType<typeof fakeData>, log: ReadLog = [], failingPreviews: ReadonlySet<string> = new Set()): McpReader {
	const inWorkspace = <T extends { readonly workspaceId: string }>(items: readonly T[], workspaceId: string) => {
		log.push(workspaceId);
		return items.filter(item => item.workspaceId === workspaceId);
	};
	return {
		assetFolders: workspaceId => ok(inWorkspace(data.folders, workspaceId)),
		assetPreview: (workspaceId, image) => {
			log.push(workspaceId);
			if (image.workspaceId !== workspaceId || failingPreviews.has(image.id)) return notFound('Asset not found.');
			return ok({ body: new TextEncoder().encode(`preview of ${image.id}`), contentType: 'image/webp' });
		},
		assets: (workspaceId, query, scope, search) => {
			if (scope !== 'all' && scope.folderId !== null && !data.folders.some(folder => folder.id === scope.folderId && folder.workspaceId === workspaceId)) return notFound('Folder not found.');
			const items = inWorkspace(data.assets, workspaceId)
				.filter(image => scope === 'all' || image.folderId === scope.folderId)
				.filter(image => search === undefined || image.name?.includes(search) === true);
			return ok({ items: items.slice(0, query.limit), nextCursor: null, total: items.length });
		},
		brandKits: workspaceId => ok(inWorkspace(data.brandKits, workspaceId)),
		components: (workspaceId, query) => {
			const items = inWorkspace(data.components, workspaceId);
			return ok({ items: items.slice(0, query.limit), nextCursor: null, total: items.length });
		},
		preview: (workspaceId, templateId, values) => {
			const template = inWorkspace(data.templates, workspaceId).find(item => item.id === templateId);
			return template ? ok({ html: `<h1>${template.name} ${values?.name ?? ''}</h1>`, text: template.name }) : notFound('Template not found.');
		},
		template: (workspaceId, templateId) => {
			const template = inWorkspace(data.templates, workspaceId).find(item => item.id === templateId);
			return template ? ok(template) : notFound('Template not found.');
		},
		templates: (workspaceId, query) => {
			const items = inWorkspace(data.templates, workspaceId).map(({ brandKitId: _, document: __, ...summary }) => summary);
			return ok({ items: items.slice(0, query.limit), nextCursor: null, total: items.length });
		},
	};
}

/** An API key with `write` access to {@link WORKSPACE_ID}. */
export const WRITE_ACCESS: McpAccess = { ...READ_ACCESS, access: 'write' };

/** The workspace and actor of every write that reached the data. */
export type WriteLog = { readonly workspaceId: string; readonly actor?: AuditActor }[];

/**
 * An in-memory writer over {@link fakeData}, filtered by workspace, that
 * validates documents like the real one.
 *
 * @param data - The data to change.
 * @param options - `full`: the storage quota is used up.
 */
export function memoryWriter(data: ReturnType<typeof fakeData>, options: { readonly full?: boolean } = {}) {
	const log: WriteLog = [];
	const writer: McpWriter = {
		downloadImage: () => ok({ bytes: new Uint8Array(4), name: 'sun.png' }),
		editorUrl: templateId => `https://app.example.com/templates/${templateId}`,
		importImage: (workspaceId, _image, input, actor) => {
			log.push({ actor, workspaceId });
			const stored = { ...asset(workspaceId, 'uploaded', input.folderId ?? null), description: input.description ?? null };
			data.assets.push(stored);
			return ok(stored);
		},
		insertTemplate: (workspaceId, input, actor) => {
			const document = validateTemplateDocument(input.document);
			if (!document.ok) return Promise.resolve({ error: document.error, ok: false });
			log.push({ actor, workspaceId });
			const template = { brandKitId: input.brandKitId ?? null, createdAt: DATE, document: document.data, id: crypto.randomUUID(), name: input.name, updatedAt: DATE, workspaceId };
			data.templates.push(template);
			return ok(template);
		},
		saveTemplate: (workspaceId, templateId, changes, actor) => {
			const index = data.templates.findIndex(item => item.id === templateId && item.workspaceId === workspaceId);
			const current = data.templates[index];
			if (!current) return notFound('Template not found.');
			log.push({ actor, workspaceId });
			const saved = { ...current, name: changes.name ?? current.name };
			data.templates[index] = saved;
			return ok(saved);
		},
		storageQuota: () => (options.full ? Promise.resolve({ error: { code: 'quota_exceeded', message: 'The storage is full.' }, ok: false }) : ok(null)),
		templateQuota: () => ok(null),
		updateAsset: (workspaceId, assetId, input) => {
			const index = data.assets.findIndex(item => item.id === assetId && item.workspaceId === workspaceId);
			const current = data.assets[index];
			if (!current) return notFound('Asset not found.');
			log.push({ workspaceId });
			const updated = { ...current, description: input.description ?? null };
			data.assets[index] = updated;
			return ok(updated);
		},
	};
	return { log, writer };
}
