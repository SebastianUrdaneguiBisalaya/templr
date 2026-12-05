import { describe, expect, test } from 'bun:test';
import { type BrandKitRow, brandKitSettingsSchema, DEFAULT_BRAND_KIT_SETTINGS, parseBrandKitId, parseCreateBrandKitInput, parseUpdateBrandKitInput, toBrandKit } from './schemas';

const row = (settings: BrandKitRow['settings']): BrandKitRow => ({
	createdAt: new Date(),
	id: crypto.randomUUID(),
	isDefault: false,
	name: 'Acme',
	settings,
	updatedAt: new Date(),
	workspaceId: crypto.randomUUID(),
});

describe('brandKitSettingsSchema', () => {
	test('fills every missing section with its default', () => {
		expect(brandKitSettingsSchema.parse({})).toEqual(DEFAULT_BRAND_KIT_SETTINGS);
	});

	test('accepts a complete brand kit, storing colors in lower case and empty texts as null', () => {
		const parsed = brandKitSettingsSchema.parse({
			...DEFAULT_BRAND_KIT_SETTINGS,
			colors: { ...DEFAULT_BRAND_KIT_SETTINGS.colors, primary: '#FF5500' },
			fonts: { body: 'georgia', heading: 'helvetica' },
			legal: { privacyPolicyUrl: ' https://acme.com/privacy ', termsUrl: '', unsubscribeUrl: '{{unsubscribe_url}}' },
			logo: { alt: 'Acme', url: 'https://cdn.acme.com/logo.png', width: 120 },
			socialLinks: [{ network: 'instagram', url: 'https://instagram.com/acme' }],
			voice: { language: 'Spanish (Peru)', tone: '   ' },
		});
		expect(parsed.colors.primary).toBe('#ff5500');
		expect(parsed.legal).toEqual({ privacyPolicyUrl: 'https://acme.com/privacy', termsUrl: null, unsubscribeUrl: '{{unsubscribe_url}}' });
		expect(parsed.voice).toEqual({ language: 'Spanish (Peru)', tone: null });
		expect(parsed.logo?.width).toBe(120);
	});

	test('keeps its output valid when parsed again', () => {
		const parsed = brandKitSettingsSchema.parse({ legal: { privacyPolicyUrl: 'https://acme.com/privacy', termsUrl: null, unsubscribeUrl: null } });
		expect(brandKitSettingsSchema.parse(parsed)).toEqual(parsed);
	});

	test.each([
		['a malformed color', { colors: { ...DEFAULT_BRAND_KIT_SETTINGS.colors, primary: 'red' } }],
		['an unknown font', { fonts: { body: 'comicSans', heading: 'arial' } }],
		['a radius out of range', { radius: 100 }],
		['a fractional content width', { contentWidth: 600.5 }],
		['a content width out of range', { contentWidth: 2000 }],
		['spacing out of range', { spacing: -1 }],
		['an unknown button variant', { button: { textColor: '#ffffff', variant: 'ghost' } }],
		['a logo URL that is not http', { logo: { alt: '', url: 'javascript:alert(1)', width: 120 } }],
		['an unknown social network', { socialLinks: [{ network: 'myspace', url: 'https://myspace.com/acme' }] }],
		['a privacy policy that is not a URL', { legal: { privacyPolicyUrl: 'privacy', termsUrl: null, unsubscribeUrl: null } }],
		['an unknown key', { theme: 'dark' }],
	])('rejects %s', (_, settings) => {
		expect(brandKitSettingsSchema.safeParse(settings).success).toBeFalse();
	});
});

describe('parseCreateBrandKitInput', () => {
	test('trims the name and starts with the default settings', () => {
		expect(parseCreateBrandKitInput({ name: '  Acme ' })).toEqual({ data: { name: 'Acme', settings: brandKitSettingsSchema.parse({}) }, ok: true });
	});

	test('rejects an empty or too long name, or invalid settings, as invalid_input', () => {
		for (const input of [{ name: '   ' }, { name: 'x'.repeat(201) }, { name: 'Acme', settings: { radius: -1 } }]) {
			const parsed = parseCreateBrandKitInput(input);
			expect(!parsed.ok && parsed.error.code).toBe('invalid_input');
		}
	});

	test('reports where the settings are invalid', () => {
		const parsed = parseCreateBrandKitInput({ name: 'Acme', settings: { colors: { ...DEFAULT_BRAND_KIT_SETTINGS.colors, text: 'black' } } });
		expect(!parsed.ok && parsed.error.issues).toEqual(['settings.colors.text: Use a hex color, #rrggbb.']);
	});
});

describe('parseUpdateBrandKitInput', () => {
	test('accepts a name, settings or both', () => {
		expect(parseUpdateBrandKitInput({ name: 'Other' }).ok).toBeTrue();
		expect(parseUpdateBrandKitInput({ settings: DEFAULT_BRAND_KIT_SETTINGS }).ok).toBeTrue();
	});

	test('rejects an empty update as invalid_input', () => {
		const parsed = parseUpdateBrandKitInput({});
		expect(!parsed.ok && parsed.error.code).toBe('invalid_input');
	});
});

describe('parseBrandKitId', () => {
	test('reports a malformed id as not_found', () => {
		const parsed = parseBrandKitId('not-a-uuid');
		expect(!parsed.ok && parsed.error.code).toBe('not_found');
	});
});

describe('toBrandKit', () => {
	test('fills sections missing from a stored row with their defaults', () => {
		const brandKit = toBrandKit(row({ radius: 12 }));
		expect(brandKit.ok && brandKit.data.settings).toEqual({ ...brandKitSettingsSchema.parse({}), radius: 12 });
	});

	test('reports corrupted stored settings as invalid_settings', () => {
		const brandKit = toBrandKit(row({ colors: 'nope' }));
		expect(!brandKit.ok && brandKit.error.code).toBe('invalid_settings');
	});
});
