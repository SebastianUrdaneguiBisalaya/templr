import { describe, expect, test } from 'bun:test';
import type { PlatformTemplateKey } from './catalog';
import { createPlatformTemplates, fillSubject, type PlatformTemplateRepository, type PlatformTemplateRow } from './service';

const welcome: PlatformTemplateRow = {
	document: {
		content: [
			{
				content: [
					{ text: 'Hi ', type: 'text' },
					{ attrs: { fallback: null, key: 'name' }, type: 'variable' },
					{ text: ', welcome!', type: 'text' },
				],
				type: 'paragraph',
			},
		],
		type: 'doc',
	},
	subject: 'Welcome to Templr, {{ name }}',
};

function repositoryOf(rows: Partial<Record<PlatformTemplateKey, PlatformTemplateRow>>): PlatformTemplateRepository & { readonly lookups: PlatformTemplateKey[] } {
	const lookups: PlatformTemplateKey[] = [];
	return {
		async findByKey(key) {
			lookups.push(key);
			return await Promise.resolve(rows[key]);
		},
		lookups,
	};
}

describe('createPlatformTemplates', () => {
	test('renders the stored template of the key with the values', async () => {
		const repository = repositoryOf({ 'auth.welcome': welcome });

		const email = await createPlatformTemplates(repository).render('auth.welcome', { name: 'Jane' });

		if (!email.ok) throw email.error;
		expect(repository.lookups).toEqual(['auth.welcome']);
		expect(email.data.subject).toBe('Welcome to Templr, Jane');
		expect(email.data.html).toContain('Jane');
		expect(email.data.text).toContain('Hi Jane, welcome!');
	});

	test('returns not_found when no template is stored for the key', async () => {
		const email = await createPlatformTemplates(repositoryOf({ 'auth.welcome': welcome })).render('auth.otp.sign-in', { code: '123456' });

		expect(email.ok).toBe(false);
		expect(email.error?.code).toBe('not_found');
	});

	test('returns invalid_template when the stored document is not a template document', async () => {
		const email = await createPlatformTemplates(repositoryOf({ 'auth.welcome': { document: { type: 'nope' }, subject: 'Hi' } })).render('auth.welcome', { name: 'Jane' });

		expect(email.ok).toBe(false);
		expect(email.error?.code).toBe('invalid_template');
	});

	test('returns invalid_template when the document does not match the editor schema', async () => {
		const document = { content: [{ type: 'unknownNode' }], type: 'doc' };

		const email = await createPlatformTemplates(repositoryOf({ 'auth.welcome': { document, subject: 'Hi' } })).render('auth.welcome', { name: 'Jane' });

		expect(email.ok).toBe(false);
		expect(email.error?.code).toBe('invalid_template');
	});

	test('returns database_error when the lookup throws', async () => {
		const repository: PlatformTemplateRepository = {
			findByKey: () => Promise.reject(new Error('connection refused')),
		};

		const email = await createPlatformTemplates(repository).render('auth.welcome', { name: 'Jane' });

		expect(email.ok).toBe(false);
		expect(email.error?.code).toBe('database_error');
	});
});

describe('fillSubject', () => {
	test('replaces every placeholder with its value', () => {
		expect(fillSubject('{{inviter_name}} invited you to {{ workspace_name }}', { inviter_name: 'Jane', workspace_name: 'Acme' })).toBe('Jane invited you to Acme');
	});

	test('empties placeholders without a value', () => {
		expect(fillSubject('New sign-in {{ device }}', {})).toBe('New sign-in');
	});

	test('keeps a subject without placeholders', () => {
		expect(fillSubject('Your sign-in code', { code: '123456' })).toBe('Your sign-in code');
	});
});
