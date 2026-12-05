import { beforeEach, describe, expect, test } from 'bun:test';
import { type AuditEventInput, userActor } from '@templr/audit/events';
import { can, type WorkspaceRole } from '@templr/auth/permissions';
import { toPage } from '@templr/database/pagination';
import { HTML_NODE_TYPE, MAX_HTML_BLOCK_BYTES, type TemplateDocument } from '@templr/templates/schemas';
import { ComponentsError, failure, success } from '../errors';
import type { ComponentRow } from './schemas';
import { type ComponentRepository, type ComponentService, componentService } from './service';

const EDITOR_WORKSPACE = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const VIEWER_WORKSPACE = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const UNKNOWN_WORKSPACE = '11111111-2222-4333-8444-555555555555';
const USER_ID = 'user-from-session';

/** The role of the user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, WorkspaceRole>> = { [EDITOR_WORKSPACE]: 'editor', [VIEWER_WORKSPACE]: 'viewer' };

const footer = { content: [{ content: [{ text: 'Footer', type: 'text' }], type: 'paragraph' }], type: 'doc' as const };
const header = { content: [{ content: [{ text: 'Header', type: 'text' }], type: 'paragraph' }], type: 'doc' as const };

/** An in-memory repository that filters by workspace, like the real one, and records the workspace of every call. */
function memoryRepository() {
	const rows = new Map<string, ComponentRow>();
	const workspaces: string[] = [];
	const owned = (workspaceId: string, id: string) => {
		workspaces.push(workspaceId);
		const row = rows.get(id);
		return row?.workspaceId === workspaceId ? row : undefined;
	};
	const repository: ComponentRepository = {
		find: (workspaceId, id) => Promise.resolve(owned(workspaceId, id)),
		insert: values => {
			workspaces.push(values.workspaceId);
			const now = new Date();
			const row: ComponentRow = { ...values, createdAt: now, id: crypto.randomUUID(), updatedAt: now };
			rows.set(row.id, row);
			return Promise.resolve(row);
		},
		list: (workspaceId, query) => {
			workspaces.push(workspaceId);
			const items = [...rows.values()].filter(row => row.workspaceId === workspaceId).map(({ document: _, ...row }) => ({ ...row, cursorAt: row.updatedAt.toISOString() }));
			return Promise.resolve(toPage(items.slice(0, query.limit + 1), query.limit, items.length));
		},
		remove: (workspaceId, id) => {
			const row = owned(workspaceId, id);
			if (row) rows.delete(id);
			return Promise.resolve(row && { id: row.id, name: row.name });
		},
		update: (workspaceId, id, changes) => {
			const row = owned(workspaceId, id);
			if (row === undefined) return Promise.resolve(undefined);
			const updated = { ...row, ...changes, updatedAt: new Date() };
			rows.set(id, updated);
			return Promise.resolve(updated);
		},
	};
	return { repository, rows, workspaces };
}

let store: ReturnType<typeof memoryRepository>;
let service: ComponentService;
const events: AuditEventInput[] = [];
const record = (event: AuditEventInput) => {
	events.push(event);
	return Promise.resolve();
};
/** Renders the text of the first paragraph, enough to tell documents apart. */
const render = (document: TemplateDocument) => Promise.resolve(success({ html: `<p>${JSON.stringify(document.content)}</p>` }));

beforeEach(() => {
	store = memoryRepository();
	events.length = 0;
	service = componentService({
		// Mirrors `requireWorkspaceAccess`: non-members get not_found, roles without the permission get forbidden.
		authorize: (_userId, workspaceId, permission) => {
			const role = ROLES[workspaceId];
			if (role === undefined) return Promise.resolve(failure(new ComponentsError('not_found', 'Workspace not found.')));
			return Promise.resolve(can([role], permission) ? success(workspaceId) : failure(new ComponentsError('forbidden', 'You cannot do this.')));
		},
		record,
		render,
		repository: store.repository,
	});
});

/** Stores a component directly, as if created earlier. */
function seed(workspaceId: string, name = 'Footer'): ComponentRow {
	const row: ComponentRow = { createdAt: new Date(), document: footer, id: crypto.randomUUID(), name, updatedAt: new Date(), workspaceId };
	store.rows.set(row.id, row);
	return row;
}

describe('componentService', () => {
	test('creates, reads, lists, updates and deletes a component as an editor', async () => {
		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { document: footer, name: 'Footer' });
		if (!created.ok) throw created.error;
		expect(created.data).toMatchObject({ document: footer, name: 'Footer', workspaceId: EDITOR_WORKSPACE });

		expect(await service.get(USER_ID, EDITOR_WORKSPACE, created.data.id)).toMatchObject({ data: { name: 'Footer' }, ok: true });
		expect(await service.list(USER_ID, EDITOR_WORKSPACE, { limit: 20, order: 'desc' })).toMatchObject({
			data: { items: [{ id: created.data.id, name: 'Footer' }], nextCursor: null, total: 1 },
			ok: true,
		});
		expect(await service.update(USER_ID, EDITOR_WORKSPACE, created.data.id, { document: header, name: 'Header' })).toMatchObject({ data: { document: header, name: 'Header' }, ok: true });
		expect(await service.delete(USER_ID, EDITOR_WORKSPACE, created.data.id)).toEqual({ data: { id: created.data.id }, ok: true });
		expect(store.rows.size).toBe(0);
	});

	test('passes the order to the repository', async () => {
		let order: string | undefined;
		const sorted = componentService({
			authorize: (_userId, workspaceId) => Promise.resolve(success(workspaceId)),
			record,
			render,
			repository: {
				...store.repository,
				list: (workspaceId, query) => {
					order = query.order;
					return store.repository.list(workspaceId, query);
				},
			},
		});
		await sorted.list(USER_ID, EDITOR_WORKSPACE, { limit: 20, order: 'asc' });
		expect(order).toBe('asc');
	});

	test('lists without documents', async () => {
		seed(EDITOR_WORKSPACE);
		const listed = await service.list(USER_ID, EDITOR_WORKSPACE, { limit: 20, order: 'desc' });
		expect(listed.ok && listed.data.items[0]).not.toHaveProperty('document');
	});

	test('lets viewers read but not write', async () => {
		const row = seed(VIEWER_WORKSPACE);

		expect((await service.get(USER_ID, VIEWER_WORKSPACE, row.id)).ok).toBeTrue();
		expect((await service.list(USER_ID, VIEWER_WORKSPACE, { limit: 20, order: 'desc' })).ok).toBeTrue();
		for (const result of [
			await service.create(USER_ID, VIEWER_WORKSPACE, { document: footer, name: 'Nope' }),
			await service.update(USER_ID, VIEWER_WORKSPACE, row.id, { name: 'Nope' }),
			await service.delete(USER_ID, VIEWER_WORKSPACE, row.id),
		]) {
			expect(!result.ok && result.error.code).toBe('forbidden');
		}
		expect(store.rows.get(row.id)?.name).toBe('Footer');
		expect(events).toEqual([]);
	});

	test('returns not_found for components of other workspaces and filters every query by the authorized workspace', async () => {
		const other = seed(VIEWER_WORKSPACE);
		store.workspaces.length = 0;

		for (const result of [
			await service.get(USER_ID, EDITOR_WORKSPACE, other.id),
			await service.update(USER_ID, EDITOR_WORKSPACE, other.id, { name: 'Taken' }),
			await service.delete(USER_ID, EDITOR_WORKSPACE, other.id),
		]) {
			expect(!result.ok && result.error.code).toBe('not_found');
		}
		expect(store.workspaces).toEqual([EDITOR_WORKSPACE, EDITOR_WORKSPACE, EDITOR_WORKSPACE]);
		expect(store.rows.get(other.id)?.name).toBe('Footer');
		expect(events).toEqual([]);
	});

	test('returns not_found for a workspace the user cannot access or a malformed id, without querying', async () => {
		store.workspaces.length = 0;
		const unknown = await service.list(USER_ID, UNKNOWN_WORKSPACE, { limit: 20, order: 'desc' });
		const malformed = await service.get(USER_ID, EDITOR_WORKSPACE, 'not-a-uuid');

		expect(!unknown.ok && unknown.error.code).toBe('not_found');
		expect(!malformed.ok && malformed.error.code).toBe('not_found');
		expect(store.workspaces).toEqual([]);
	});

	test('saves HTML blocks sanitized', async () => {
		const unsafe = { content: [{ attrs: { html: '<p>Hi</p><script>steal()</script>' }, type: HTML_NODE_TYPE }], type: 'doc' as const };
		const safe = { content: [{ attrs: { html: '<p>Hi</p>' }, type: HTML_NODE_TYPE }], type: 'doc' as const };
		const row = seed(EDITOR_WORKSPACE);

		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { document: unsafe, name: 'Html' });
		await service.update(USER_ID, EDITOR_WORKSPACE, row.id, { document: unsafe });

		if (!created.ok) throw created.error;
		expect(store.rows.get(created.data.id)?.document).toEqual(safe);
		expect(store.rows.get(row.id)?.document).toEqual(safe);
	});

	test('rejects an HTML block over the size limit, without saving', async () => {
		const large = { content: [{ attrs: { html: 'a'.repeat(MAX_HTML_BLOCK_BYTES + 1) }, type: HTML_NODE_TYPE }], type: 'doc' as const };

		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { document: large, name: 'Large' });

		expect(!created.ok && created.error.code).toBe('invalid_document');
		expect(store.rows.size).toBe(0);
	});

	test('rejects a component inside a component, without saving', async () => {
		const nested = { content: [{ attrs: { componentId: crypto.randomUUID() }, type: 'component' }], type: 'doc' as const };
		const row = seed(EDITOR_WORKSPACE);

		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { document: nested, name: 'Nested' });
		const updated = await service.update(USER_ID, EDITOR_WORKSPACE, row.id, { document: nested });

		expect(!created.ok && created.error.code).toBe('invalid_document');
		expect(!updated.ok && updated.error.code).toBe('invalid_document');
		expect(store.rows.size).toBe(1);
		expect(store.rows.get(row.id)?.document).toEqual(footer);
		expect(events).toEqual([]);
	});

	test('records every change in the audit log with the session user', async () => {
		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { document: footer, name: 'Footer' });
		if (!created.ok) throw created.error;
		const id = created.data.id;
		await service.get(USER_ID, EDITOR_WORKSPACE, id);
		await service.list(USER_ID, EDITOR_WORKSPACE, { limit: 20, order: 'desc' });
		await service.update(USER_ID, EDITOR_WORKSPACE, id, { name: 'Header' });
		await service.update(USER_ID, EDITOR_WORKSPACE, id, { document: header });
		await service.delete(USER_ID, EDITOR_WORKSPACE, id);

		const actor = userActor(USER_ID);
		expect(events).toEqual([
			{ action: 'component.created', actor, metadata: { name: 'Footer' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'component.updated', actor, coalesce: false, metadata: { documentChanged: false, name: 'Header', previousName: 'Footer' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'component.updated', actor, coalesce: true, metadata: { documentChanged: true, name: 'Header' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'component.deleted', actor, metadata: { name: 'Header' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
		]);
	});

	test('returns database_error when the database fails', async () => {
		const failing = componentService({
			authorize: (_userId, workspaceId) => Promise.resolve(success(workspaceId)),
			record,
			render,
			repository: { ...store.repository, list: () => Promise.reject(new Error('connection refused')) },
		});
		const listed = await failing.list(USER_ID, EDITOR_WORKSPACE, { limit: 20, order: 'desc' });
		expect(!listed.ok && listed.error.code).toBe('database_error');
	});

	test('renders the current content of a component, also for viewers', async () => {
		const row = seed(VIEWER_WORKSPACE);
		const rendered = await service.preview(USER_ID, VIEWER_WORKSPACE, row.id);
		expect(rendered).toEqual({ data: { html: `<p>${JSON.stringify(footer.content)}</p>`, id: row.id, name: 'Footer' }, ok: true });

		store.rows.set(row.id, { ...row, document: header });
		const updated = await service.preview(USER_ID, VIEWER_WORKSPACE, row.id);
		expect(updated.ok && updated.data.html).toContain('Header');
	});

	test('reports a deleted component or one of another workspace as not_found when rendering', async () => {
		const other = seed(VIEWER_WORKSPACE);
		for (const [workspaceId, id] of [
			[EDITOR_WORKSPACE, other.id],
			[EDITOR_WORKSPACE, crypto.randomUUID()],
			[UNKNOWN_WORKSPACE, other.id],
		] as const) {
			const rendered = await service.preview(USER_ID, workspaceId, id);
			expect(!rendered.ok && rendered.error.code).toBe('not_found');
		}
	});

	test('returns render_failed when the component cannot be rendered', async () => {
		const failing = componentService({
			authorize: (_userId, workspaceId) => Promise.resolve(success(workspaceId)),
			record,
			render: () => Promise.resolve(failure(new ComponentsError('render_failed', 'The template could not be rendered.'))),
			repository: store.repository,
		});
		const row = seed(EDITOR_WORKSPACE);
		const rendered = await failing.preview(USER_ID, EDITOR_WORKSPACE, row.id);
		expect(!rendered.ok && rendered.error.code).toBe('render_failed');
	});
});
