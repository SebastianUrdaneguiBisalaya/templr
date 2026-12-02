/**
 * Ready-made email sections (presets): headers, footers and more, inserted in
 * the editor as regular blocks (sections, columns, text, links, social
 * icons...). They add no node types, so a document made with them saves,
 * renders and imports like any other. Their placeholder texts are given by
 * the caller, translated. Pure, so the editor and the tests share them.
 *
 * @module
 */

import type { TemplateNode } from '../render/document';
import { SOCIAL_NODE_TYPE } from '../render/social';

/** The placeholder texts the presets use, by key. */
export const SECTION_PRESET_TEXT_KEYS = ['companyName', 'tagline', 'home', 'blog', 'contact', 'address', 'rights', 'reason', 'unsubscribe', 'preferences'] as const;

/** A key of {@link SECTION_PRESET_TEXT_KEYS}. */
export type SectionPresetTextKey = (typeof SECTION_PRESET_TEXT_KEYS)[number];

/** The placeholder texts of the presets, translated by the caller. */
export type SectionPresetTexts = Readonly<Record<SectionPresetTextKey, string>>;

/** The categories presets are grouped in. */
export const SECTION_PRESET_CATEGORIES = ['header', 'footer'] as const;

/** A category of {@link SECTION_PRESET_CATEGORIES}. */
export type SectionPresetCategory = (typeof SECTION_PRESET_CATEGORIES)[number];

/** The ids of the presets, in the order the editor lists them; each is the key of its translated name. */
export const SECTION_PRESET_IDS = ['headerCentered', 'headerTagline', 'headerNavigation', 'footerSimple', 'footerSocial', 'footerColumns'] as const;

/** An id of {@link SECTION_PRESET_IDS}. */
export type SectionPresetId = (typeof SECTION_PRESET_IDS)[number];

/** A ready-made section. */
export interface SectionPreset {
	/** Builds its blocks with the given texts. */
	readonly build: (texts: SectionPresetTexts) => readonly TemplateNode[];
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

const section = (content: readonly TemplateNode[], style: string): TemplateNode => ({ attrs: { style }, content: [...content], type: 'section' });

const twoColumns = (left: readonly TemplateNode[], right: readonly TemplateNode[]): TemplateNode => ({
	content: [
		{ content: [...left], type: 'columnsColumn' },
		{ content: [...right], type: 'columnsColumn' },
	],
	type: 'twoColumns',
});

/**
 * Every preset, in the order the editor lists them.
 *
 * @example
 * ```ts
 * const footer = SECTION_PRESETS.find(preset => preset.id === 'footerSimple');
 * editor.commands.insertContent(footer.build(texts));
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
];
