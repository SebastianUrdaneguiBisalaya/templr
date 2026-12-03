import { describe, expect, mock, test } from 'bun:test';

// `members.ts` imports the database client, which validates its environment on import; only the page building is tested here.
mock.module('@templr/database', () => ({ db: {} }));

const { decodeCursor, pageCursorSchema } = await import('@templr/database/pagination');
const { toMemberPage } = await import('./members');

const rowOf = (index: number) => ({
	createdAt: new Date(`2026-12-0${index}T10:00:00Z`),
	cursorAt: `2026-12-0${index} 10:00:00.123456+00`,
	email: `member${index}@example.com`,
	id: `7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5${index}`,
	image: null,
	name: `Member ${index}`,
	role: 'editor',
	userId: `9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6${index}`,
});

describe('toMemberPage', () => {
	test('keeps the extra row out and points the cursor at the last member of the page', () => {
		const page = toMemberPage([rowOf(3), rowOf(2), rowOf(1)], 2, 3);

		expect(page.items.map(item => item.id)).toEqual([rowOf(3).id, rowOf(2).id]);
		expect(page.total).toBe(3);
		expect(page.nextCursor && decodeCursor(page.nextCursor, pageCursorSchema)).toEqual({ at: rowOf(2).cursorAt, id: rowOf(2).id });
	});

	test('has no next page when every row fits', () => {
		const page = toMemberPage([rowOf(2), rowOf(1)], 2, 2);

		expect(page.nextCursor).toBeNull();
		expect(page.items).toHaveLength(2);
	});

	test('returns members without the cursor timestamp', () => {
		const [item] = toMemberPage([rowOf(1)], 20, 1).items;
		const { cursorAt: _, ...member } = rowOf(1);

		expect(item).toEqual(member);
	});
});
