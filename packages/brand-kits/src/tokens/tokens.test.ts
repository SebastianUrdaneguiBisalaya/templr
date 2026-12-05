import { describe, expect, test } from 'bun:test';
import { brandKitSettingsSchema } from '../manage/schemas';
import { BRAND_TOKENS, toTemplateBrand } from './tokens';

describe('toTemplateBrand', () => {
	test('gives a value to every token, with font stacks and sizes in pixels', () => {
		const brand = toTemplateBrand(brandKitSettingsSchema.parse({ fonts: { body: 'verdana', heading: 'georgia' }, radius: 10 }));

		expect(Object.keys(brand.tokens).sort()).toEqual(BRAND_TOKENS.map(token => token.name).sort());
		expect(brand.tokens['font-heading']).toBe("Georgia, 'Times New Roman', serif");
		expect(brand.tokens.radius).toBe('10px');
	});

	test('derives the button colors from its variant', () => {
		const colors = { primary: '#ff0055' };
		const filled = toTemplateBrand(brandKitSettingsSchema.parse({ button: { textColor: '#ffffff', variant: 'filled' }, colors: { ...brandKitSettingsSchema.parse({}).colors, ...colors } }));
		const outline = toTemplateBrand(brandKitSettingsSchema.parse({ button: { textColor: '#ffffff', variant: 'outline' }, colors: { ...brandKitSettingsSchema.parse({}).colors, ...colors } }));

		expect([filled.tokens['button-background'], filled.tokens['button-text']]).toEqual(['#ff0055', '#ffffff']);
		expect([outline.tokens['button-background'], outline.tokens['button-text']]).toEqual(['transparent', '#ff0055']);
	});

	test('fills only the legal links that are set, and keeps the social links', () => {
		const brand = toTemplateBrand(
			brandKitSettingsSchema.parse({
				legal: { privacyPolicyUrl: 'https://acme.test/privacy', termsUrl: '', unsubscribeUrl: '*|UNSUB|*' },
				socialLinks: [{ network: 'github', url: 'https://github.com/acme' }],
			})
		);

		expect(brand.variables).toEqual({ brand_privacy_url: 'https://acme.test/privacy', brand_unsubscribe_url: '*|UNSUB|*' });
		expect(brand.socialLinks).toEqual([{ network: 'github', url: 'https://github.com/acme' }]);
	});
});
