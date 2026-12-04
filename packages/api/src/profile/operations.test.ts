import { describe, expect, test } from 'bun:test';
import type { Avatar, AvatarUpload } from '@templr/assets';
import { AssetsError } from '@templr/assets/errors';
import type { Profile } from '@templr/auth';
import { AuthError } from '@templr/auth/errors';
import type { BillingService, BillingSubscription } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';
import { type ProfileApi, profileOperations } from './operations';

const USER_ID = 'user-from-session';
const KEY = 'avatars/7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f/0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70.png';

const profile: Profile = { canChangeAvatar: true, email: 'ada@example.com', id: USER_ID, image: null, name: 'Ada', signInMethod: 'email_code' };
const upload: AvatarUpload = { expiresAt: new Date('2026-12-01T00:05:00Z'), key: KEY, upload: { fields: { key: KEY }, url: 'https://bucket.example.com' }, url: `https://cdn.example.com/${KEY}` };
const avatar: Avatar = { image: upload.url };
const subscription: BillingSubscription = {
	amount: 10,
	cancelledAt: new Date('2026-12-03T12:00:00Z'),
	createdAt: new Date('2026-11-03T12:00:00Z'),
	currency: 'USD',
	frequency: 1,
	frequencyType: 'months',
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	nextPaymentAt: null,
	paidUntil: null,
	planId: null,
	status: 'cancelled',
};

/** A fake profile API that records the user id of every call; `google` makes it a Google account. */
function fakeProfile(calls: string[], google: boolean, blocked = false): ProfileApi {
	const forbidden = { error: new AssetsError('forbidden', 'Accounts that sign in with Google use their Google picture.'), ok: false as const };
	return {
		checkAccountDeletion: userId => {
			calls.push(`check:${userId}`);
			return Promise.resolve(blocked ? { error: new AuthError('conflict', 'You are the only owner of a workspace with other members.'), ok: false } : { data: null, ok: true });
		},
		confirmAvatarUpload: userId => {
			calls.push(userId);
			return Promise.resolve(google ? forbidden : { data: avatar, ok: true });
		},
		createAvatarUpload: userId => {
			calls.push(userId);
			return Promise.resolve(google ? forbidden : { data: upload, ok: true });
		},
		deleteAccount: userId => {
			calls.push(`delete:${userId}`);
			return Promise.resolve({ data: { id: userId }, ok: true });
		},
		getProfile: userId => {
			calls.push(userId);
			return Promise.resolve({ data: { ...profile, canChangeAvatar: !google, signInMethod: google ? 'google' : 'email_code' }, ok: true });
		},
		updateProfile: (userId, input) => {
			calls.push(userId);
			return Promise.resolve({ data: { name: input.name.trim() }, ok: true });
		},
	};
}

/** What the fake billing's `cancel` answers. */
type Cancel = 'cancelled' | 'none' | 'provider_error';

function fakeBilling(calls: string[], cancel: Cancel): Pick<BillingService, 'cancel'> {
	return {
		cancel: userId => {
			calls.push(`cancel:${userId}`);
			if (cancel === 'cancelled') return Promise.resolve({ data: subscription, ok: true });
			const code = cancel === 'none' ? 'not_found' : 'provider_error';
			return Promise.resolve({ error: new BillingError(code, 'Could not cancel.'), ok: false });
		},
	};
}

function setup(options: { readonly blocked?: boolean; readonly cancel?: Cancel | null; readonly google?: boolean; readonly signedIn?: boolean } = {}) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = profileOperations({
		currentUser: () => Promise.resolve(options.signedIn === false ? { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false } : { data: USER_ID, ok: true }),
		billing: options.cancel === null ? null : fakeBilling(calls, options.cancel ?? 'none'),
		profile: fakeProfile(calls, options.google ?? false, options.blocked ?? false),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('profile operations', () => {
	test('read the profile of the session user without refreshing', async () => {
		const { calls, operations, refreshes } = setup();
		expect(await operations.get()).toEqual({ data: profile, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(0);
	});

	test('rename the session user and refresh the page', async () => {
		const { calls, operations, refreshes } = setup();
		expect(await operations.update({ name: ' Ada Lovelace ' })).toEqual({ data: { name: 'Ada Lovelace' }, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(1);
	});

	test('start an avatar upload without refreshing, and refresh once it is confirmed', async () => {
		const { operations, refreshes } = setup();
		expect(await operations.createAvatarUpload({ contentType: 'image/png', sizeBytes: 2048 })).toEqual({ data: upload, ok: true });
		expect(refreshes()).toBe(0);
		expect(await operations.confirmAvatarUpload(KEY)).toEqual({ data: avatar, ok: true });
		expect(refreshes()).toBe(1);
	});

	test('return forbidden to Google accounts that change their avatar', async () => {
		const { operations, refreshes } = setup({ google: true });
		expect((await operations.createAvatarUpload({ contentType: 'image/png', sizeBytes: 2048 })).ok).toBe(false);
		const confirmed = await operations.confirmAvatarUpload(KEY);
		expect(confirmed.ok ? null : confirmed.error.code).toBe('forbidden');
		expect(refreshes()).toBe(0);
	});

	test('require a session', async () => {
		const { calls, operations } = setup({ signedIn: false });
		const result = await operations.update({ name: 'Ada' });
		expect(result.ok ? null : result.error.code).toBe('unauthorized');
		expect(calls).toEqual([]);
	});

	test('reject a key that is not text', async () => {
		const { calls, operations } = setup();
		// Reflect.apply passes a value the signature does not allow, as a client could.
		const result = await Reflect.apply(operations.confirmAvatarUpload, undefined, [42]);
		expect(result.ok ? null : result.error.code).toBe('invalid_input');
		expect(calls).toEqual([]);
	});

	test('cancel the subscription, then delete the account of the session user', async () => {
		const { calls, operations, refreshes } = setup({ cancel: 'cancelled' });
		expect(await operations.deleteAccount()).toEqual({ data: { id: USER_ID }, ok: true });
		expect(calls).toEqual([`check:${USER_ID}`, `cancel:${USER_ID}`, `delete:${USER_ID}`]);
		expect(refreshes()).toBe(1);
	});

	test('delete an account without a subscription, or without billing', async () => {
		for (const cancel of ['none', null] as const) {
			const { calls, operations } = setup({ cancel });
			expect((await operations.deleteAccount()).ok).toBe(true);
			expect(calls.at(-1)).toBe(`delete:${USER_ID}`);
		}
	});

	test('keep the account when the subscription cannot be cancelled', async () => {
		const { calls, operations } = setup({ cancel: 'provider_error' });
		const result = await operations.deleteAccount();
		expect(result.ok ? null : result.error.code).toBe('provider_error');
		expect(calls).toEqual([`check:${USER_ID}`, `cancel:${USER_ID}`]);
	});

	test('keep the account and the subscription of the only owner of a shared workspace', async () => {
		const { calls, operations } = setup({ blocked: true, cancel: 'cancelled' });
		const result = await operations.deleteAccount();
		expect(result.ok ? null : result.error.code).toBe('conflict');
		expect(calls).toEqual([`check:${USER_ID}`]);
	});
});
