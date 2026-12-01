import { describe, expect, test } from 'bun:test';
import { toPublicUser } from './public-user';

describe('toPublicUser', () => {
	const user = {
		createdAt: new Date('2026-11-30T00:00:00Z'),
		email: 'john.doe@example.com',
		emailVerified: true,
		id: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
		image: 'https://example.com/john.png',
		name: 'John Doe',
		updatedAt: new Date('2026-11-30T00:00:00Z'),
	};

	test('keeps only the public fields', () => {
		expect(toPublicUser(user)).toEqual({ email: user.email, id: user.id, image: user.image, name: user.name });
	});

	test('turns a missing image into null', () => {
		expect(toPublicUser({ ...user, image: undefined }).image).toBeNull();
	});
});
