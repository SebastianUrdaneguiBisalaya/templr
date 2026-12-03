import { describe, expect, test } from 'bun:test';
import { createTemplateExtensions } from '@templr/render/extensions';
import { savedTemplateDocumentSchema } from '@templr/render/saved';
import { getSchema } from '@tiptap/core';
import { renderTemplate } from '../render/render';
import { SECTION_PRESET_CATEGORIES, SECTION_PRESET_IDS, SECTION_PRESET_IMAGE_PATHS, SECTION_PRESET_TEXT_KEYS, SECTION_PRESETS, type SectionPresetImages, type SectionPresetTexts } from './presets';

/** Each text is its own key, so tests can find where it lands. */
const TEXTS = Object.fromEntries(SECTION_PRESET_TEXT_KEYS.map(key => [key, `[${key}]`])) as SectionPresetTexts; // Built from the full key list, so every key is present.

const IMAGES: SectionPresetImages = {
	avatar: `https://templr.test${SECTION_PRESET_IMAGE_PATHS.avatar}`,
	logo: `https://templr.test${SECTION_PRESET_IMAGE_PATHS.logo}`,
	photo: `https://templr.test${SECTION_PRESET_IMAGE_PATHS.photo}`,
};

const schema = getSchema(createTemplateExtensions());

describe('SECTION_PRESETS', () => {
	test('lists every preset once, in the order of the ids', () => {
		expect(SECTION_PRESETS.map(preset => preset.id)).toEqual([...SECTION_PRESET_IDS]);
	});

	test('has presets in every category', () => {
		for (const category of SECTION_PRESET_CATEGORIES) expect(SECTION_PRESETS.filter(preset => preset.category === category).length).toBeGreaterThan(0);
	});

	test('headers with a logo and avatars render their placeholder images', async () => {
		const html = async (id: string) => {
			const preset = SECTION_PRESETS.find(candidate => candidate.id === id);
			const rendered = preset ? await renderTemplate({ document: { content: [...preset.build(TEXTS, IMAGES)], type: 'doc' } }) : null;
			return rendered?.ok ? rendered.data.html : '';
		};

		expect(await html('headerLogo')).toContain(IMAGES.logo);
		expect(await html('headerLogoNavigation')).toContain(IMAGES.logo);
		const avatars = await html('avatarGroup');
		expect(avatars.split(IMAGES.avatar).length - 1).toBe(3);
		expect(avatars).toContain('border-radius:32px');
		expect(await html('avatarSingle')).toContain('border-radius:32px');
	});

	test('pricing and marketing presets render their buttons', async () => {
		// A button renders its text in a padded inline-block span, unlike a paragraph.
		const buttons = async (id: string, key: string) => {
			const preset = SECTION_PRESETS.find(candidate => candidate.id === id);
			const rendered = preset ? await renderTemplate({ document: { content: [...preset.build(TEXTS, IMAGES)], type: 'doc' } }) : null;
			return rendered?.ok ? rendered.data.html.split(`mso-text-raise:5.25px">[${key}]</span>`).length - 1 : 0;
		};

		expect(await buttons('pricingSingle', 'choosePlan')).toBe(1);
		expect(await buttons('pricingTwo', 'choosePlan')).toBe(2);
		expect(await buttons('marketingHero', 'getStarted')).toBe(1);
		expect(await buttons('marketingCta', 'getStarted')).toBe(1);
		expect(await buttons('marketingFeature', 'learnMore')).toBe(1);
	});

	test('feedback ratings are links', async () => {
		const ratingLinks = async (id: string, style: string) => {
			const preset = SECTION_PRESETS.find(candidate => candidate.id === id);
			const rendered = preset ? await renderTemplate({ document: { content: [...preset.build(TEXTS, IMAGES)], type: 'doc' } }) : null;
			return rendered?.ok ? (rendered.data.html.match(new RegExp(`<a href="#"[^>]*${style}`, 'g'))?.length ?? 0) : 0;
		};

		expect(await ratingLinks('feedbackStars', 'color:#f59e0b')).toBe(5);
		expect(await ratingLinks('feedbackNumbers', 'border:1px solid #e5e7eb')).toBe(11);
	});

	test('galleries render their placeholder photos', async () => {
		const count = async (id: string) => {
			const preset = SECTION_PRESETS.find(candidate => candidate.id === id);
			const rendered = preset ? await renderTemplate({ document: { content: [...preset.build(TEXTS, IMAGES)], type: 'doc' } }) : null;
			return rendered?.ok ? rendered.data.html.split(IMAGES.photo).length - 1 : 0;
		};

		expect(await count('galleryTwo')).toBe(2);
		expect(await count('galleryThree')).toBe(3);
		expect(await count('galleryGrid')).toBe(4);
	});

	for (const preset of SECTION_PRESETS) {
		test(`${preset.id} matches the editor schema, can be saved and renders with its texts`, async () => {
			const document = { content: [...preset.build(TEXTS, IMAGES)], type: 'doc' as const };

			expect(() => schema.nodeFromJSON(document).check()).not.toThrow();
			expect(savedTemplateDocumentSchema.safeParse(document).success).toBe(true);
			const rendered = await renderTemplate({ document });
			expect(rendered.ok).toBe(true);
			const used = SECTION_PRESET_TEXT_KEYS.filter(key => JSON.stringify(document).includes(`[${key}]`));
			expect(used.length).toBeGreaterThan(0);
			for (const key of used) expect(rendered.ok && rendered.data.html).toContain(`[${key}]`);
		});
	}
});
