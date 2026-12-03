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

import type { TemplateNode } from '@templr/render/document';
import { SOCIAL_NODE_TYPE } from '@templr/render/social';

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
	'planName',
	'planPrice',
	'planPeriod',
	'planDescription',
	'planName2',
	'planPrice2',
	'choosePlan',
	'quote',
	'stat1Value',
	'stat1Label',
	'stat2Value',
	'stat2Label',
	'stat3Value',
	'stat3Label',
	'heroTitle',
	'heroText',
	'getStarted',
	'ctaTitle',
	'ctaText',
	'featureTitle',
	'featureText',
	'learnMore',
	'feedbackTitle',
	'feedbackHint',
	'npsTitle',
	'notLikely',
	'veryLikely',
	'productName',
	'productPrice',
	'productDescription',
	'productName2',
	'productPrice2',
	'buyNow',
	'viewProduct',
	'orderTitle',
	'subtotal',
	'subtotalPrice',
	'shipping',
	'shippingPrice',
	'total',
	'totalPrice',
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
export const SECTION_PRESET_CATEGORIES = ['header', 'footer', 'avatar', 'list', 'links', 'gallery', 'pricing', 'testimonial', 'stats', 'marketing', 'feedback', 'ecommerce'] as const;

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
	'pricingSingle',
	'pricingTwo',
	'testimonialCentered',
	'testimonialQuote',
	'statsThree',
	'statsTwo',
	'marketingHero',
	'marketingCta',
	'marketingFeature',
	'feedbackStars',
	'feedbackNumbers',
	'productSingle',
	'productTwo',
	'orderSummary',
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

/** A button linking to `#`, with the given alignment. */
const button = (value: string, alignment: string): TemplateNode => ({ attrs: { alignment, href: '#' }, content: [text(value)], type: 'button' });

/** A pricing plan: name, price and period, description, the features with a check mark and a button, centered. */
const plan = (texts: SectionPresetTexts, name: string, price: string): TemplateNode[] => [
	heading(3, name, 'center'),
	paragraph([text(price, [{ type: 'bold' }]), text(` ${texts.planPeriod}`)], { alignment: 'center', style: 'font-size:28px;line-height:1.3' }),
	paragraph([text(texts.planDescription)], { alignment: 'center', style: 'color:#6b7280' }),
	...[texts.feature1, texts.feature2, texts.feature3].map(feature => paragraph([text('✓', [{ type: 'bold' }]), text(`  ${feature}`)], { alignment: 'center' })),
	button(texts.choosePlan, 'center'),
];

/** The bordered card a pricing plan sits in. */
const CARD = 'border:1px solid #e5e7eb;border-radius:8px;padding:24px';

/** A stat: a large value with a small label below, centered. */
/** A star of a rating: a link, large and amber, without underline. */
const STAR_LINK = 'color:#f59e0b;font-size:28px;text-decoration:none';

/** A number of a rating: a link in a small bordered box. */
const NUMBER_LINK = 'display:inline-block;padding:4px 9px;border:1px solid #e5e7eb;border-radius:4px;color:#111827;text-decoration:none';

/** Rating links (each links to `#`, for the user to set), separated by spaces. */
const ratings = (values: readonly string[], style: string): TemplateNode[] => values.flatMap((value, index) => (index === 0 ? [link(value, style)] : [text(' '), link(value, style)]));

/** A row of an order summary: a label on the left and an amount on the right. */
const orderRow = (label: readonly TemplateNode[], amount: readonly TemplateNode[]): TemplateNode => twoColumns([paragraph(label)], [paragraph(amount, { alignment: 'right' })]);

const stat = (value: string, label: string): TemplateNode[] => [heading(2, value, 'center'), paragraph([text(label)], { alignment: 'center', style: SMALL })];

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
	{
		build: texts => [section(plan(texts, texts.planName, texts.planPrice), CARD)],
		category: 'pricing',
		id: 'pricingSingle',
	},
	{
		build: texts => [section([twoColumns([section(plan(texts, texts.planName, texts.planPrice), CARD)], [section(plan(texts, texts.planName2, texts.planPrice2), CARD)])], 'padding:16px 0')],
		category: 'pricing',
		id: 'pricingTwo',
	},
	{
		build: (texts, images) => [
			section(
				[
					avatar(images.avatar, texts.name),
					paragraph([text(texts.quote, [{ type: 'italic' }])], { alignment: 'center', style: 'font-size:18px;line-height:1.5' }),
					paragraph([text(texts.name, [{ type: 'bold' }])], { alignment: 'center' }),
					paragraph([text(texts.role)], { alignment: 'center', style: SMALL }),
				],
				'padding:24px 0'
			),
		],
		category: 'testimonial',
		id: 'testimonialCentered',
	},
	{
		build: texts => [
			section(
				[{ content: [paragraph([text(texts.quote)])], type: 'blockquote' }, paragraph([text(texts.name, [{ type: 'bold' }]), text(` · ${texts.role}`)], { style: SMALL })],
				'padding:16px 0'
			),
		],
		category: 'testimonial',
		id: 'testimonialQuote',
	},
	{
		build: texts => [section([threeColumns([stat(texts.stat1Value, texts.stat1Label), stat(texts.stat2Value, texts.stat2Label), stat(texts.stat3Value, texts.stat3Label)])], 'padding:24px 0')],
		category: 'stats',
		id: 'statsThree',
	},
	{
		build: texts => [section([twoColumns(stat(texts.stat1Value, texts.stat1Label), stat(texts.stat2Value, texts.stat2Label))], 'padding:24px 0')],
		category: 'stats',
		id: 'statsTwo',
	},
	{
		build: (texts, images) => [
			section(
				[
					photo(images.photo, texts.photo, 540),
					heading(1, texts.heroTitle, 'center'),
					paragraph([text(texts.heroText)], { alignment: 'center', style: 'color:#6b7280' }),
					button(texts.getStarted, 'center'),
				],
				'padding:24px 0'
			),
		],
		category: 'marketing',
		id: 'marketingHero',
	},
	{
		build: texts => [
			section(
				[heading(2, texts.ctaTitle, 'center'), paragraph([text(texts.ctaText)], { alignment: 'center', style: 'color:#6b7280' }), button(texts.getStarted, 'center')],
				'background-color:#f3f4f6;border-radius:8px;padding:32px 24px'
			),
		],
		category: 'marketing',
		id: 'marketingCta',
	},
	{
		build: (texts, images) => [
			section(
				[
					twoColumns(
						[photo(images.photo, texts.photo, 270)],
						[heading(3, texts.featureTitle), paragraph([text(texts.featureText)], { style: 'color:#6b7280' }), button(texts.learnMore, 'left')]
					),
				],
				'padding:16px 0'
			),
		],
		category: 'marketing',
		id: 'marketingFeature',
	},
	{
		build: texts => [
			section(
				[
					heading(3, texts.feedbackTitle, 'center'),
					paragraph(ratings(['★', '★', '★', '★', '★'], STAR_LINK), { alignment: 'center' }),
					paragraph([text(texts.feedbackHint)], { alignment: 'center', style: SMALL }),
				],
				'padding:24px 0'
			),
		],
		category: 'feedback',
		id: 'feedbackStars',
	},
	{
		build: texts => [
			section(
				[
					heading(3, texts.npsTitle, 'center'),
					paragraph(
						ratings(
							Array.from({ length: 11 }, (_, score) => String(score)),
							NUMBER_LINK
						),
						{ alignment: 'center' }
					),
					twoColumns([paragraph([text(texts.notLikely)], { style: SMALL })], [paragraph([text(texts.veryLikely)], { alignment: 'right', style: SMALL })]),
				],
				'padding:24px 0'
			),
		],
		category: 'feedback',
		id: 'feedbackNumbers',
	},
	{
		build: (texts, images) => [
			section(
				[
					photo(images.photo, texts.productName, 360),
					heading(3, texts.productName, 'center'),
					paragraph([text(texts.productPrice, [{ type: 'bold' }])], { alignment: 'center', style: 'font-size:20px' }),
					paragraph([text(texts.productDescription)], { alignment: 'center', style: 'color:#6b7280' }),
					button(texts.buyNow, 'center'),
				],
				'padding:24px 0'
			),
		],
		category: 'ecommerce',
		id: 'productSingle',
	},
	{
		build: (texts, images) => {
			const product = (name: string, price: string): TemplateNode[] => [
				photo(images.photo, name, 270),
				paragraph([text(name, [{ type: 'bold' }])], { alignment: 'center' }),
				paragraph([text(price)], { alignment: 'center', style: 'color:#6b7280' }),
				paragraph([link(texts.viewProduct)], { alignment: 'center' }),
			];
			return [section([twoColumns(product(texts.productName, texts.productPrice), product(texts.productName2, texts.productPrice2))], 'padding:16px 0')];
		},
		category: 'ecommerce',
		id: 'productTwo',
	},
	{
		build: texts => [
			section(
				[
					heading(3, texts.orderTitle),
					orderRow([text(`${texts.productName} × 1`)], [text(texts.productPrice)]),
					orderRow([text(`${texts.productName2} × 1`)], [text(texts.productPrice2)]),
					{ type: 'horizontalRule' },
					orderRow([text(texts.subtotal)], [text(texts.subtotalPrice)]),
					orderRow([text(texts.shipping)], [text(texts.shippingPrice)]),
					orderRow([text(texts.total, [{ type: 'bold' }])], [text(texts.totalPrice, [{ type: 'bold' }])]),
				],
				'padding:16px 0'
			),
		],
		category: 'ecommerce',
		id: 'orderSummary',
	},
];
