/**
 * Ready-made email sections (presets): headers, footers and more, inserted in
 * the editor as regular blocks (sections, columns, text, links, social
 * icons...). They add no node types, so a document made with them saves,
 * renders and imports like any other. Their placeholder texts are given by
 * the caller, translated, and so are the URLs of their placeholder images
 * (served by the instance at {@link SECTION_PRESET_IMAGE_PATHS}). Pure, so the
 * editor and the tests share them.
 *
 * @module
 */

import type { TemplateNode } from '../render/document';
import { SOCIAL_NODE_TYPE } from '../render/social';

/** The placeholder texts the presets use, by key. */
export const SECTION_PRESET_TEXT_KEYS = [
	'companyName',
	'tagline',
	'home',
	'blog',
	'contact',
	'address',
	'rights',
	'reason',
	'unsubscribe',
	'preferences',
	'name',
	'role',
	'stepsTitle',
	'step1',
	'step2',
	'step3',
	'feature1',
	'feature2',
	'feature3',
	'linksTitle',
	'help',
	'photo',
] as const;

/** A key of {@link SECTION_PRESET_TEXT_KEYS}. */
export type SectionPresetTextKey = (typeof SECTION_PRESET_TEXT_KEYS)[number];

/** The placeholder texts of the presets, translated by the caller. */
export type SectionPresetTexts = Readonly<Record<SectionPresetTextKey, string>>;

/**
 * The paths the instance serves the placeholder images at (PNG, as email
 * clients do not show SVG). They are placeholders: the user deletes them and
 * inserts their own image.
 */
export const SECTION_PRESET_IMAGE_PATHS = { avatar: '/placeholders/avatar.png', logo: '/placeholders/logo.png', photo: '/placeholders/photo.png' } as const;

/** The absolute URLs of the placeholder images, by name of {@link SECTION_PRESET_IMAGE_PATHS}. */
export type SectionPresetImages = Readonly<Record<keyof typeof SECTION_PRESET_IMAGE_PATHS, string>>;

/** The categories presets are grouped in. */
export const SECTION_PRESET_CATEGORIES = ['header', 'footer', 'avatar', 'list', 'links', 'gallery'] as const;

/** A category of {@link SECTION_PRESET_CATEGORIES}. */
export type SectionPresetCategory = (typeof SECTION_PRESET_CATEGORIES)[number];

/** The ids of the presets, in the order the editor lists them; each is the key of its translated name. */
export const SECTION_PRESET_IDS = [
	'headerCentered',
	'headerTagline',
	'headerNavigation',
	'headerLogo',
	'headerLogoNavigation',
	'footerSimple',
	'footerSocial',
	'footerColumns',
	'avatarSingle',
	'avatarGroup',
	'listSteps',
	'listChecks',
	'linksRow',
	'linksList',
	'galleryTwo',
	'galleryThree',
	'galleryGrid',
] as const;

/** An id of {@link SECTION_PRESET_IDS}. */
export type SectionPresetId = (typeof SECTION_PRESET_IDS)[number];

/** A ready-made section. */
export interface SectionPreset {
	/** Builds its blocks with the given texts and placeholder images. */
	readonly build: (texts: SectionPresetTexts, images: SectionPresetImages) => readonly TemplateNode[];
	readonly category: SectionPresetCategory;
	readonly id: SectionPresetId;
}

/** Muted small text, for footers. */
const SMALL = 'font-size:12px;line-height:1.5;color:#6b7280';
/** Navigation links: no underline, inherited color. */
const NAV_LINK = 'color:#111827;text-decoration:none';

const text = (value: string, marks?: TemplateNode['marks']): TemplateNode => ({ ...(marks ? { marks } : {}), text: value, type: 'text' });

const link = (value: string, style?: string): TemplateNode => text(value, [{ attrs: { href: '#', target: '_blank', ...(style ? { style } : {}) }, type: 'link' }]);

/** Links separated by a middle dot. */
const links = (values: readonly string[], style?: string): TemplateNode[] => values.flatMap((value, index) => (index === 0 ? [link(value, style)] : [text('  ·  '), link(value, style)]));

const paragraph = (content: readonly TemplateNode[], options: { readonly alignment?: string; readonly style?: string } = {}): TemplateNode => ({
	attrs: { ...(options.alignment ? { alignment: options.alignment } : {}), ...(options.style ? { style: options.style } : {}) },
	content: [...content],
	type: 'paragraph',
});

const heading = (level: number, value: string, alignment?: string): TemplateNode => ({ attrs: { level, ...(alignment ? { alignment } : {}) }, content: [text(value)], type: 'heading' });

/** The size of avatars, in pixels; round with a border radius of half of it. */
const AVATAR_SIZE = 64;

/** An image block of the given size, in pixels. */
const image = (src: string, options: { readonly alignment: string; readonly alt: string; readonly height: number; readonly style?: string; readonly width: number }): TemplateNode => ({
	attrs: { alignment: options.alignment, alt: options.alt, height: String(options.height), src, width: String(options.width), ...(options.style ? { style: options.style } : {}) },
	type: 'image',
});

const logo = (src: string, alt: string, alignment: string): TemplateNode => image(src, { alignment, alt, height: 48, width: 160 });

const avatar = (src: string, alt: string): TemplateNode => image(src, { alignment: 'center', alt, height: AVATAR_SIZE, style: `border-radius:${AVATAR_SIZE / 2}px`, width: AVATAR_SIZE });

/** An avatar with a name and a role below it, centered. */
const person = (texts: SectionPresetTexts, images: SectionPresetImages): TemplateNode[] => [
	avatar(images.avatar, texts.name),
	paragraph([text(texts.name, [{ type: 'bold' }])], { alignment: 'center' }),
	paragraph([text(texts.role)], { alignment: 'center', style: SMALL }),
];

/** A photo of the given width, in pixels, at the 3:2 ratio of the placeholder. */
const photo = (src: string, alt: string, width: number): TemplateNode => image(src, { alignment: 'center', alt, height: Math.round((width * 2) / 3), width });

/** A bullet or numbered list with one paragraph per item. */
const list = (type: 'bulletList' | 'orderedList', items: readonly (readonly TemplateNode[])[]): TemplateNode => ({
	content: items.map(item => ({ content: [paragraph(item)], type: 'listItem' })),
	type,
});

const section = (content: readonly TemplateNode[], style: string): TemplateNode => ({ attrs: { style }, content: [...content], type: 'section' });

const twoColumns = (left: readonly TemplateNode[], right: readonly TemplateNode[]): TemplateNode => ({
	content: [
		{ content: [...left], type: 'columnsColumn' },
		{ content: [...right], type: 'columnsColumn' },
	],
	type: 'twoColumns',
});

const threeColumns = (columns: readonly [readonly TemplateNode[], readonly TemplateNode[], readonly TemplateNode[]]): TemplateNode => ({
	content: columns.map(content => ({ content: [...content], type: 'columnsColumn' })),
	type: 'threeColumns',
});

/**
 * Every preset, in the order the editor lists them.
 *
 * @example
 * ```ts
 * const footer = SECTION_PRESETS.find(preset => preset.id === 'footerSimple');
 * editor.commands.insertContent(footer.build(texts, images));
 * ```
 */
export const SECTION_PRESETS: readonly SectionPreset[] = [
	{
		build: texts => [section([heading(2, texts.companyName, 'center')], 'padding:24px 0')],
		category: 'header',
		id: 'headerCentered',
	},
	{
		build: texts => [
			section([heading(2, texts.companyName, 'center'), paragraph([text(texts.tagline)], { alignment: 'center', style: 'color:#6b7280' })], 'padding:24px 0'),
			{ type: 'horizontalRule' },
		],
		category: 'header',
		id: 'headerTagline',
	},
	{
		build: texts => [section([twoColumns([heading(3, texts.companyName)], [paragraph(links([texts.home, texts.blog, texts.contact], NAV_LINK), { alignment: 'right' })])], 'padding:16px 0')],
		category: 'header',
		id: 'headerNavigation',
	},
	{
		build: (texts, images) => [section([logo(images.logo, texts.companyName, 'center')], 'padding:24px 0')],
		category: 'header',
		id: 'headerLogo',
	},
	{
		build: (texts, images) => [
			section([twoColumns([logo(images.logo, texts.companyName, 'left')], [paragraph(links([texts.home, texts.blog, texts.contact], NAV_LINK), { alignment: 'right' })])], 'padding:16px 0'),
		],
		category: 'header',
		id: 'headerLogoNavigation',
	},
	{
		build: texts => [
			{ type: 'horizontalRule' },
			section(
				[
					paragraph([text(texts.rights)], { alignment: 'center', style: SMALL }),
					paragraph([text(texts.address)], { alignment: 'center', style: SMALL }),
					paragraph(links([texts.unsubscribe, texts.preferences]), { alignment: 'center', style: SMALL }),
				],
				'padding:16px 0'
			),
		],
		category: 'footer',
		id: 'footerSimple',
	},
	{
		build: texts => [
			section(
				[
					paragraph([text(texts.companyName, [{ type: 'bold' }])], { alignment: 'center' }),
					{ type: SOCIAL_NODE_TYPE },
					paragraph([text(texts.address)], { alignment: 'center', style: SMALL }),
					paragraph([text(`${texts.reason} `), link(texts.unsubscribe)], { alignment: 'center', style: SMALL }),
				],
				'padding:24px 0'
			),
		],
		category: 'footer',
		id: 'footerSocial',
	},
	{
		build: texts => [
			{ type: 'horizontalRule' },
			section(
				[
					twoColumns(
						[paragraph([text(texts.companyName, [{ type: 'bold' }])]), paragraph([text(texts.address)], { style: SMALL })],
						[paragraph(links([texts.unsubscribe, texts.preferences]), { alignment: 'right', style: SMALL })]
					),
				],
				'padding:16px 0'
			),
		],
		category: 'footer',
		id: 'footerColumns',
	},
	{
		build: (texts, images) => [section(person(texts, images), 'padding:24px 0')],
		category: 'avatar',
		id: 'avatarSingle',
	},
	{
		build: (texts, images) => [section([threeColumns([person(texts, images), person(texts, images), person(texts, images)])], 'padding:24px 0')],
		category: 'avatar',
		id: 'avatarGroup',
	},
	{
		build: texts => [
			section(
				[
					heading(3, texts.stepsTitle),
					list(
						'orderedList',
						[texts.step1, texts.step2, texts.step3].map(step => [text(step)])
					),
				],
				'padding:16px 0'
			),
		],
		category: 'list',
		id: 'listSteps',
	},
	{
		build: texts => [
			section(
				[texts.feature1, texts.feature2, texts.feature3].map(feature => paragraph([text('✓', [{ type: 'bold' }]), text(`  ${feature}`)])),
				'padding:16px 0'
			),
		],
		category: 'list',
		id: 'listChecks',
	},
	{
		build: texts => [section([paragraph(links([texts.home, texts.blog, texts.help, texts.contact], NAV_LINK), { alignment: 'center' })], 'padding:16px 0')],
		category: 'links',
		id: 'linksRow',
	},
	{
		build: texts => [
			section(
				[
					heading(3, texts.linksTitle),
					list(
						'bulletList',
						[texts.home, texts.blog, texts.help].map(value => [link(value)])
					),
				],
				'padding:16px 0'
			),
		],
		category: 'links',
		id: 'linksList',
	},
	{
		build: (texts, images) => [section([twoColumns([photo(images.photo, texts.photo, 270)], [photo(images.photo, texts.photo, 270)])], 'padding:16px 0')],
		category: 'gallery',
		id: 'galleryTwo',
	},
	{
		build: (texts, images) => [
			section([threeColumns([[photo(images.photo, texts.photo, 180)], [photo(images.photo, texts.photo, 180)], [photo(images.photo, texts.photo, 180)]])], 'padding:16px 0'),
		],
		category: 'gallery',
		id: 'galleryThree',
	},
	{
		build: (texts, images) => [
			section(
				[
					twoColumns([photo(images.photo, texts.photo, 270)], [photo(images.photo, texts.photo, 270)]),
					twoColumns([photo(images.photo, texts.photo, 270)], [photo(images.photo, texts.photo, 270)]),
				],
				'padding:16px 0'
			),
		],
		category: 'gallery',
		id: 'galleryGrid',
	},
];
