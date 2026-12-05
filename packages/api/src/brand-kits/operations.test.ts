import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { BrandKit } from '@templr/brand-kits';
import { BrandKitsError } from '@templr/brand-kits/errors';
import { brandKitSettingsSchema } from '@templr/brand-kits/schemas';
import { type BrandKitsApi, brandKitOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const BRAND_KIT_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

const brandKit: BrandKit = {
	createdAt: new Date('2026-12-05T00:00:00Z'),
	id: BRAND_KIT_ID,
	isDefault: true,
	name: 'Acme',
	settings: brandKitSettingsSchema.parse({}),
	updatedAt: new Date('2026-12-05T00:00:00Z'),
	workspaceId: WORKSPACE_ID,
};

/** The role of the session user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, 'editor' | 'viewer'>> = { [OTHER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'editor' };

const notFound = () => ({ error: new BrandKitsError('not_found', 'Brand kit not found.'), ok: false as const });
const forbidden = () => ({ error: new BrandKitsError('forbidden', 'You cannot change brand kits in this workspace.'), ok: false as const });

/** A fake `@templr/brand-kits` that mirrors its access rules and records every user id it gets. */
function fakeBrandKits(calls: string[]): BrandKitsApi {
	const access = (userId: string, workspaceId: string, write: boolean) => {
		calls.push(userId);
		const role = ROLES[workspaceId];
		if (role === undefined) return notFound();
		if (write && role === 'viewer') return forbidden();
		return undefined;
	};
	const found = (brandKitId: string) => (brandKitId === BRAND_KIT_ID ? undefined : notFound());
	return {
		createBrandKit: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: brandKit, ok: true }),
		deleteBrandKit: (userId, workspaceId, brandKitId) => Promise.resolve(access(userId, workspaceId, true) ?? found(brandKitId) ?? { data: { id: brandKitId }, ok: true }),
		getBrandKit: (userId, workspaceId, brandKitId) => Promise.resolve(access(userId, workspaceId, false) ?? found(brandKitId) ?? { data: brandKit, ok: true }),
		listBrandKits: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: [brandKit], ok: true }),
		setDefaultBrandKit: (userId, workspaceId, brandKitId) => Promise.resolve(access(userId, workspaceId, true) ?? found(brandKitId) ?? { data: brandKit, ok: true }),
		updateBrandKit: (userId, workspaceId, brandKitId) =>
			Promise.resolve(access(userId, workspaceId, true) ?? found(brandKitId) ?? { error: new BrandKitsError('database_error', 'update brand_kits failed: connection refused'), ok: false }),
	};
}

function setup(signedIn = true) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = brandKitOperations({
		brandKits: fakeBrandKits(calls),
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('brand kit operations', () => {
	test('use the user of the session and refresh the page after a write', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.create(WORKSPACE_ID, { name: 'Acme' })).toEqual({ data: brandKit, ok: true });
		expect(await operations.setDefault(WORKSPACE_ID, BRAND_KIT_ID)).toEqual({ data: brandKit, ok: true });
		expect(await operations.delete(WORKSPACE_ID, BRAND_KIT_ID)).toEqual({ data: { id: BRAND_KIT_ID }, ok: true });
		expect(calls).toEqual([USER_ID, USER_ID, USER_ID]);
		expect(refreshes()).toBe(3);
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations, refreshes } = setup(false);

		expect(await operations.update(WORKSPACE_ID, BRAND_KIT_ID, { name: 'Other' })).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
		expect(refreshes()).toBe(0);
	});

	test('let viewers read but not write', async () => {
		const { operations, refreshes } = setup();

		expect((await operations.get(OTHER_WORKSPACE_ID, BRAND_KIT_ID)).ok).toBeTrue();
		expect((await operations.list(OTHER_WORKSPACE_ID)).ok).toBeTrue();
		for (const result of [
			await operations.create(OTHER_WORKSPACE_ID, { name: 'Nope' }),
			await operations.update(OTHER_WORKSPACE_ID, BRAND_KIT_ID, { name: 'Nope' }),
			await operations.setDefault(OTHER_WORKSPACE_ID, BRAND_KIT_ID),
			await operations.delete(OTHER_WORKSPACE_ID, BRAND_KIT_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
	});

	test('return not_found for a workspace the user cannot access or a missing brand kit', async () => {
		const { operations } = setup();

		expect(await operations.list('11111111-2222-4333-8444-555555555555')).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.get(WORKSPACE_ID, '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d')).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('hide the message of server errors', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.update(WORKSPACE_ID, BRAND_KIT_ID, { name: 'Other' })).toEqual({
			error: { code: 'database_error', issues: [], message: 'Something went wrong. Try again later.' },
			ok: false,
		});
		expect(refreshes()).toBe(0);
	});
});
