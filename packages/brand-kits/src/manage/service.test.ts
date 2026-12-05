import { beforeEach, describe, expect, test } from 'bun:test';
import { type AuditEventInput, userActor } from '@templr/audit/events';
import { can, type WorkspaceRole } from '@templr/auth/permissions';
import { BrandKitsError, failure, success } from '../errors';
import { type BrandKitRow, brandKitSettingsSchema } from './schemas';
import { type BrandKitRepository, type BrandKitService, brandKitService } from './service';

const EDITOR_WORKSPACE = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const VIEWER_WORKSPACE = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const UNKNOWN_WORKSPACE = '11111111-2222-4333-8444-555555555555';
const USER_ID = 'user-from-session';

/** The role of the user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, WorkspaceRole>> = { [EDITOR_WORKSPACE]: 'editor', [VIEWER_WORKSPACE]: 'viewer' };

const defaults = brandKitSettingsSchema.parse({});

/**
 * An in-memory repository that filters by workspace and keeps one default per
 * workspace, like the real one, and records the workspace of every call.
 */
function memoryRepository() {
	const rows = new Map<string, BrandKitRow>();
	const workspaces: string[] = [];
	const inWorkspace = (workspaceId: string) => [...rows.values()].filter(row => row.workspaceId === workspaceId);
	const owned = (workspaceId: string, id: string) => {
		workspaces.push(workspaceId);
		const row = rows.get(id);
		return row?.workspaceId === workspaceId ? row : undefined;
	};
	const sorted = (workspaceId: string) => {
		workspaces.push(workspaceId);
		return inWorkspace(workspaceId).sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));
	};
	const repository: BrandKitRepository = {
		find: (workspaceId, id) => Promise.resolve(owned(workspaceId, id)),
		insert: values => {
			workspaces.push(values.workspaceId);
			const now = new Date();
			const row: BrandKitRow = { ...values, createdAt: now, id: crypto.randomUUID(), isDefault: !inWorkspace(values.workspaceId).some(kit => kit.isDefault), updatedAt: now };
			rows.set(row.id, row);
			return Promise.resolve(row);
		},
		list: workspaceId => Promise.resolve(sorted(workspaceId).map(({ settings: _, ...row }) => row)),
		listWithSettings: workspaceId => Promise.resolve(sorted(workspaceId)),
		makeDefault: (workspaceId, id) => {
			const row = owned(workspaceId, id);
			if (row === undefined) return Promise.resolve(undefined);
			for (const kit of inWorkspace(workspaceId)) rows.set(kit.id, { ...kit, isDefault: kit.id === id });
			return Promise.resolve(rows.get(id));
		},
		remove: (workspaceId, id) => {
			const row = owned(workspaceId, id);
			if (row === undefined) return Promise.resolve(undefined);
			rows.delete(id);
			const [next] = inWorkspace(workspaceId).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
			if (row.isDefault && next) rows.set(next.id, { ...next, isDefault: true });
			return Promise.resolve({ id: row.id, name: row.name });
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
let service: BrandKitService;
const events: AuditEventInput[] = [];
const record = (event: AuditEventInput) => {
	events.push(event);
	return Promise.resolve();
};

beforeEach(() => {
	store = memoryRepository();
	events.length = 0;
	service = brandKitService({
		// Mirrors `requireWorkspaceAccess`: non-members get not_found, roles without the permission get forbidden.
		authorize: (_userId, workspaceId, permission) => {
			const role = ROLES[workspaceId];
			if (role === undefined) return Promise.resolve(failure(new BrandKitsError('not_found', 'Workspace not found.')));
			return Promise.resolve(can([role], permission) ? success(workspaceId) : failure(new BrandKitsError('forbidden', 'You cannot do this.')));
		},
		record,
		repository: store.repository,
	});
});

/** Stores a brand kit directly, as if created earlier. */
function seed(workspaceId: string, name = 'Acme', isDefault = false, updatedAt = new Date()): BrandKitRow {
	const row: BrandKitRow = { createdAt: updatedAt, id: crypto.randomUUID(), isDefault, name, settings: defaults, updatedAt, workspaceId };
	store.rows.set(row.id, row);
	return row;
}

describe('brandKitService', () => {
	test('creates, reads, lists, updates and deletes a brand kit as an editor', async () => {
		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { name: 'Acme' });
		if (!created.ok) throw created.error;
		expect(created.data).toMatchObject({ isDefault: true, name: 'Acme', settings: defaults, workspaceId: EDITOR_WORKSPACE });

		expect(await service.get(USER_ID, EDITOR_WORKSPACE, created.data.id)).toMatchObject({ data: { name: 'Acme' }, ok: true });
		expect(await service.list(USER_ID, EDITOR_WORKSPACE)).toMatchObject({ data: [{ id: created.data.id, isDefault: true, name: 'Acme' }], ok: true });

		const settings = { ...defaults, radius: 12 };
		expect(await service.update(USER_ID, EDITOR_WORKSPACE, created.data.id, { name: 'Acme Kids', settings })).toMatchObject({ data: { name: 'Acme Kids', settings }, ok: true });
		expect(await service.delete(USER_ID, EDITOR_WORKSPACE, created.data.id)).toEqual({ data: { id: created.data.id }, ok: true });
		expect(store.rows.size).toBe(0);
	});

	test('makes the first brand kit of a workspace its default, and only that one', async () => {
		const first = await service.create(USER_ID, EDITOR_WORKSPACE, { name: 'Acme' });
		const second = await service.create(USER_ID, EDITOR_WORKSPACE, { name: 'Acme Kids' });
		expect(first.ok && first.data.isDefault).toBeTrue();
		expect(second.ok && second.data.isDefault).toBeFalse();
	});

	test('lists without settings, the default first', async () => {
		seed(EDITOR_WORKSPACE, 'Beta');
		seed(EDITOR_WORKSPACE, 'Zeta', true);
		seed(EDITOR_WORKSPACE, 'Alpha');
		const listed = await service.list(USER_ID, EDITOR_WORKSPACE);
		if (!listed.ok) throw listed.error;
		expect(listed.data.map(kit => kit.name)).toEqual(['Zeta', 'Alpha', 'Beta']);
		expect(listed.data[0]).not.toHaveProperty('settings');
	});

	test('reads every brand kit of a workspace with its settings, the default first', async () => {
		seed(EDITOR_WORKSPACE, 'Beta');
		seed(EDITOR_WORKSPACE, 'Zeta', true);
		seed(VIEWER_WORKSPACE, 'Other');
		const read = await service.read(EDITOR_WORKSPACE);
		if (!read.ok) throw read.error;
		expect(read.data.map(kit => [kit.name, kit.settings])).toEqual([
			['Zeta', defaults],
			['Beta', defaults],
		]);
	});

	test('read reports stored settings that are no longer valid', async () => {
		const row = seed(EDITOR_WORKSPACE);
		store.rows.set(row.id, { ...row, settings: { radius: 'round' } });
		expect((await service.read(EDITOR_WORKSPACE)).error?.code).toBe('invalid_settings');
	});

	test('changes the default brand kit, keeping a single one', async () => {
		const previous = seed(EDITOR_WORKSPACE, 'Acme', true);
		const next = seed(EDITOR_WORKSPACE, 'Acme Kids');

		expect(await service.setDefault(USER_ID, EDITOR_WORKSPACE, next.id)).toMatchObject({ data: { id: next.id, isDefault: true }, ok: true });
		expect(store.rows.get(previous.id)?.isDefault).toBeFalse();
		expect([...store.rows.values()].filter(row => row.isDefault)).toHaveLength(1);
	});

	test('passes the default to the most recently updated brand kit when the default is deleted', async () => {
		const deleted = seed(EDITOR_WORKSPACE, 'Acme', true, new Date('2026-12-03T00:00:00Z'));
		seed(EDITOR_WORKSPACE, 'Old', false, new Date('2026-12-01T00:00:00Z'));
		const recent = seed(EDITOR_WORKSPACE, 'Recent', false, new Date('2026-12-02T00:00:00Z'));

		await service.delete(USER_ID, EDITOR_WORKSPACE, deleted.id);
		expect([...store.rows.values()].filter(row => row.isDefault).map(row => row.id)).toEqual([recent.id]);
	});

	test('rejects invalid settings without saving', async () => {
		const row = seed(EDITOR_WORKSPACE);

		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { name: 'Acme', settings: { contentWidth: 10 } });
		const updated = await service.update(USER_ID, EDITOR_WORKSPACE, row.id, { settings: { colors: { ...defaults.colors, primary: 'blue' } } });

		expect(!created.ok && created.error.code).toBe('invalid_input');
		expect(!updated.ok && updated.error.code).toBe('invalid_input');
		expect(store.rows.size).toBe(1);
		expect(store.rows.get(row.id)?.settings).toEqual(defaults);
		expect(events).toEqual([]);
	});

	test('lets viewers read but not write', async () => {
		const row = seed(VIEWER_WORKSPACE);

		expect((await service.get(USER_ID, VIEWER_WORKSPACE, row.id)).ok).toBeTrue();
		expect((await service.list(USER_ID, VIEWER_WORKSPACE)).ok).toBeTrue();
		for (const result of [
			await service.create(USER_ID, VIEWER_WORKSPACE, { name: 'Nope' }),
			await service.update(USER_ID, VIEWER_WORKSPACE, row.id, { name: 'Nope' }),
			await service.setDefault(USER_ID, VIEWER_WORKSPACE, row.id),
			await service.delete(USER_ID, VIEWER_WORKSPACE, row.id),
		]) {
			expect(!result.ok && result.error.code).toBe('forbidden');
		}
		expect(store.rows.get(row.id)).toMatchObject({ isDefault: false, name: 'Acme' });
		expect(events).toEqual([]);
	});

	test('returns not_found for brand kits of other workspaces and filters every query by the authorized workspace', async () => {
		const other = seed(VIEWER_WORKSPACE);
		store.workspaces.length = 0;

		for (const result of [
			await service.get(USER_ID, EDITOR_WORKSPACE, other.id),
			await service.update(USER_ID, EDITOR_WORKSPACE, other.id, { name: 'Taken' }),
			await service.setDefault(USER_ID, EDITOR_WORKSPACE, other.id),
			await service.delete(USER_ID, EDITOR_WORKSPACE, other.id),
		]) {
			expect(!result.ok && result.error.code).toBe('not_found');
		}
		expect(store.workspaces).toEqual([EDITOR_WORKSPACE, EDITOR_WORKSPACE, EDITOR_WORKSPACE, EDITOR_WORKSPACE]);
		expect(store.rows.get(other.id)).toMatchObject({ isDefault: false, name: 'Acme' });
		expect(events).toEqual([]);
	});

	test('returns not_found for a workspace the user cannot access or a malformed id, without querying', async () => {
		store.workspaces.length = 0;
		const unknown = await service.list(USER_ID, UNKNOWN_WORKSPACE);
		const malformed = await service.get(USER_ID, EDITOR_WORKSPACE, 'not-a-uuid');

		expect(!unknown.ok && unknown.error.code).toBe('not_found');
		expect(!malformed.ok && malformed.error.code).toBe('not_found');
		expect(store.workspaces).toEqual([]);
	});

	test('reports corrupted stored settings as invalid_settings', async () => {
		const row = seed(EDITOR_WORKSPACE);
		store.rows.set(row.id, { ...row, settings: { colors: 'nope' } });

		const read = await service.get(USER_ID, EDITOR_WORKSPACE, row.id);
		expect(!read.ok && read.error.code).toBe('invalid_settings');
	});

	test('records every change in the audit log with the session user', async () => {
		const created = await service.create(USER_ID, EDITOR_WORKSPACE, { name: 'Acme' });
		if (!created.ok) throw created.error;
		const id = created.data.id;
		await service.get(USER_ID, EDITOR_WORKSPACE, id);
		await service.list(USER_ID, EDITOR_WORKSPACE);
		await service.update(USER_ID, EDITOR_WORKSPACE, id, { name: 'Acme Kids' });
		await service.update(USER_ID, EDITOR_WORKSPACE, id, { settings: { radius: 0 } });
		await service.setDefault(USER_ID, EDITOR_WORKSPACE, id);
		await service.delete(USER_ID, EDITOR_WORKSPACE, id);

		const actor = userActor(USER_ID);
		expect(events).toEqual([
			{ action: 'brand_kit.created', actor, metadata: { name: 'Acme' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'brand_kit.updated', actor, metadata: { name: 'Acme Kids', previousName: 'Acme', settingsChanged: false }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'brand_kit.updated', actor, metadata: { name: 'Acme Kids', settingsChanged: true }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'brand_kit.default_changed', actor, metadata: { name: 'Acme Kids' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
			{ action: 'brand_kit.deleted', actor, metadata: { name: 'Acme Kids' }, resourceId: id, workspaceId: EDITOR_WORKSPACE },
		]);
	});

	test('returns database_error when the database fails', async () => {
		const failing = brandKitService({
			authorize: (_userId, workspaceId) => Promise.resolve(success(workspaceId)),
			record,
			repository: { ...store.repository, list: () => Promise.reject(new Error('connection refused')) },
		});
		const listed = await failing.list(USER_ID, EDITOR_WORKSPACE);
		expect(!listed.ok && listed.error.code).toBe('database_error');
	});
});
