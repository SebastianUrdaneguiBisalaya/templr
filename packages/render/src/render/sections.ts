/**
 * The library of pre-designed sections: a hero, a call to action, a product
 * grid, a testimonial and a legal footer, each a fragment of regular blocks
 * (sections, columns, headings, text, images, buttons). An email is built by
 * picking sections and filling their slots (texts, images and links) instead
 * of designing layouts, e.g. by the AI through the MCP or by the user in the
 * editor.
 *
 * Every style references brand tokens (`var(--brand-<name>)`), never a fixed
 * color or font, so a section takes the look of the brand kit the template
 * renders with. Pure, so the editor, the API and the MCP share it.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import type { RenderResult } from '../types';
import { brandTokenReference } from './brand';
import type { TemplateDocument, TemplateNode } from './document';

/** A token reference, e.g. `token('primary')` is `var(--brand-primary)`. */
const token = brandTokenReference;

/** The longest text a text slot holds. */
export const MAX_SECTION_TEXT_LENGTH = 1000;

/** The longest URL an image or link slot holds. */
export const MAX_SECTION_URL_LENGTH = 2048;

/** A text slot: plain text, which may contain `{{ variables }}`. */
export const sectionTextSlotSchema = z.string().trim().min(1).max(MAX_SECTION_TEXT_LENGTH);

/** A URL: absolute (`https://…`, `mailto:…`), a brand variable (`{{ brand_privacy_url }}`) or the merge tag of the email provider, which stays as written. */
const urlSchema = z.string().trim().min(1).max(MAX_SECTION_URL_LENGTH);

/** An image slot: where the image is and its alternative text. */
export const sectionImageSlotSchema = z.strictObject({
	alt: z.string().trim().max(MAX_SECTION_TEXT_LENGTH).default('').describe('The alternative text of the image.'),
	src: urlSchema.describe('The absolute URL of the image (PNG, JPG or GIF).'),
});

/** A link slot: the text that is shown and where it goes. */
export const sectionLinkSlotSchema = z.strictObject({
	href: urlSchema.describe(
		'Where the link goes: an absolute URL. Variables are not filled in URLs: a `{{brand_x}}` variable of the brand kit is, and anything else, such as the merge tag of the email provider (`{{unsubscribe_url}}`), stays as written for the provider to fill.'
	),
	label: sectionTextSlotSchema.describe('The text of the link.'),
});

/** A link of the legal footer: its URL is the brand kit's when it is not given. */
const legalLinkSlotSchema = z.strictObject({
	href: urlSchema.optional().describe("Where the link goes; the brand kit's link when it is not given."),
	label: sectionTextSlotSchema.describe('The text of the link.'),
});

/** The keys of the sections, in the order the editor lists them. */
export const SECTION_KEYS = ['hero', 'callToAction', 'productGrid', 'testimonial', 'legalFooter'] as const;

/** A key of {@link SECTION_KEYS}. */
export type SectionKey = (typeof SECTION_KEYS)[number];

/** The slots of each section. */
export const sectionSlotSchemas = {
	callToAction: z.strictObject({
		button: sectionLinkSlotSchema.describe('The button.'),
		text: sectionTextSlotSchema.optional().describe('A sentence below the heading.'),
		title: sectionTextSlotSchema.describe('The heading.'),
	}),
	hero: z.strictObject({
		button: sectionLinkSlotSchema.optional().describe('The main button.'),
		image: sectionImageSlotSchema.optional().describe('A wide image above the heading.'),
		text: sectionTextSlotSchema.describe('One or two sentences below the heading.'),
		title: sectionTextSlotSchema.describe('The main heading of the email.'),
	}),
	legalFooter: z.strictObject({
		address: sectionTextSlotSchema.optional().describe('The postal address of the sender.'),
		notice: sectionTextSlotSchema.describe('The copyright notice, e.g. "© 2026 Acme. All rights reserved."'),
		privacy: legalLinkSlotSchema.optional().describe('The link to the privacy policy.'),
		terms: legalLinkSlotSchema.optional().describe('The link to the terms of service.'),
		unsubscribe: legalLinkSlotSchema.describe('The link to unsubscribe.'),
	}),
	productGrid: z.strictObject({
		products: z
			.array(
				z.strictObject({
					image: sectionImageSlotSchema.describe('The photo of the product.'),
					link: sectionLinkSlotSchema.describe('The button to the product, e.g. "Buy now".'),
					name: sectionTextSlotSchema.describe('The name of the product.'),
					price: sectionTextSlotSchema.optional().describe('The price, as shown, e.g. "$49".'),
				})
			)
			.min(2)
			.max(4)
			.describe('Two to four products: two or three are shown in one row, four in two rows of two.'),
		title: sectionTextSlotSchema.optional().describe('A heading above the products.'),
	}),
	testimonial: z.strictObject({
		author: sectionTextSlotSchema.describe('The name of the person quoted.'),
		avatar: sectionImageSlotSchema.optional().describe('A photo of the person, shown round.'),
		quote: sectionTextSlotSchema.describe('What the person said, without quotation marks.'),
		role: sectionTextSlotSchema.optional().describe('Who the person is, e.g. "CEO at Acme".'),
	}),
} as const satisfies Readonly<Record<SectionKey, z.ZodType>>;

/** The content of a section's slots, as validated. */
export type SectionContent<Key extends SectionKey> = z.output<(typeof sectionSlotSchemas)[Key]>;

/** The content of a section's slots, to fill it with. */
export type SectionContentInput<Key extends SectionKey> = z.input<(typeof sectionSlotSchemas)[Key]>;

/** A section of the library. */
export interface SectionDefinition {
	/** What the section is and when to use it, in English, for the AI. */
	readonly description: string;
	readonly key: SectionKey;
	/** The schema of its slots, with a description of each one (`z.toJSONSchema` gives them to the AI). */
	readonly slots: (typeof sectionSlotSchemas)[SectionKey];
}

/** Every section, in the order of {@link SECTION_KEYS}. */
export const SECTIONS: readonly SectionDefinition[] = [
	{
		description: 'The opening of an email: a large heading, a short text, an optional wide image above them and an optional button. Use it once, at the top.',
		key: 'hero',
		slots: sectionSlotSchemas.hero,
	},
	{
		description: 'A highlighted box with a heading, an optional sentence and a button, to ask the reader to do one thing. Use it after the content that motivates it.',
		key: 'callToAction',
		slots: sectionSlotSchemas.callToAction,
	},
	{
		description: 'Two to four products side by side, each with a photo, a name, an optional price and a button. Use it to show products or offers.',
		key: 'productGrid',
		slots: sectionSlotSchemas.productGrid,
	},
	{ description: 'A quote from a customer with their name, an optional role and an optional round photo. Use it as social proof.', key: 'testimonial', slots: sectionSlotSchemas.testimonial },
	{
		description:
			'The end of an email: the copyright notice, an optional address and the unsubscribe, privacy and terms links, which use the links of the brand kit when no URL is given. Use it once, at the bottom.',
		key: 'legalFooter',
		slots: sectionSlotSchemas.legalFooter,
	},
];

/** A section to fill: its key and the content of its slots. */
export const sectionInputSchema = z.discriminatedUnion('key', [
	z.strictObject({ content: sectionSlotSchemas.hero, key: z.literal('hero') }),
	z.strictObject({ content: sectionSlotSchemas.callToAction, key: z.literal('callToAction') }),
	z.strictObject({ content: sectionSlotSchemas.productGrid, key: z.literal('productGrid') }),
	z.strictObject({ content: sectionSlotSchemas.testimonial, key: z.literal('testimonial') }),
	z.strictObject({ content: sectionSlotSchemas.legalFooter, key: z.literal('legalFooter') }),
]);

/** A section to fill, see {@link sectionInputSchema}. */
export type SectionInput = z.input<typeof sectionInputSchema>;

/** The variables of the brand kit's legal links, used by the legal footer when a link has no URL. */
const LEGAL_LINK_VARIABLES = { privacy: '{{brand_privacy_url}}', terms: '{{brand_terms_url}}', unsubscribe: '{{brand_unsubscribe_url}}' } as const;

/** The text between the links of the legal footer. */
const LINK_SEPARATOR = '  ·  ';

/** The space around and between blocks. */
const SPACING = `padding:${token('spacing')}`;
/** Headings: the heading font in the text color. */
const HEADING = `font-family:${token('font-heading')};color:${token('text')}`;
/** Body text: the body font in the text color. */
const BODY = `font-family:${token('font-body')};color:${token('text')}`;
/** Secondary text: the body font in the muted text color. */
const MUTED = `font-family:${token('font-body')};color:${token('muted-text')}`;
/** Buttons: the brand's button colors and radius. */
const BUTTON = `background-color:${token('button-background')};color:${token('button-text')};border-radius:${token('radius')};font-family:${token('font-body')}`;
/** Links: the brand's link color. */
const LINK = `color:${token('link')}`;

const text = (value: string, marks?: TemplateNode['marks']): TemplateNode => ({ ...(marks ? { marks } : {}), text: value, type: 'text' });

const paragraph = (content: readonly TemplateNode[], style: string, alignment = 'left'): TemplateNode => ({ attrs: { alignment, style }, content: [...content], type: 'paragraph' });

const heading = (level: 1 | 2 | 3, value: string, alignment = 'left'): TemplateNode => ({ attrs: { alignment, level, style: HEADING }, content: [text(value)], type: 'heading' });

const button = (link: z.output<typeof sectionLinkSlotSchema>, alignment = 'left'): TemplateNode => ({
	attrs: { alignment, href: link.href, style: BUTTON },
	content: [text(link.label)],
	type: 'button',
});

const anchor = (label: string, href: string): TemplateNode => text(label, [{ attrs: { href, style: LINK, target: '_blank' }, type: 'link' }]);

/** An image as wide as its column, with the brand's radius. */
const image = (slot: z.output<typeof sectionImageSlotSchema>): TemplateNode => ({
	attrs: { alignment: 'center', alt: slot.alt, height: 'auto', src: slot.src, style: `width:100%;height:auto;border-radius:${token('radius')}`, width: '100%' },
	type: 'image',
});

/** The size of a testimonial's photo, in pixels; round with a radius of half of it. */
const AVATAR_SIZE = 64;

const avatar = (slot: z.output<typeof sectionImageSlotSchema>): TemplateNode => ({
	attrs: { alignment: 'center', alt: slot.alt, height: String(AVATAR_SIZE), src: slot.src, style: `border-radius:${AVATAR_SIZE / 2}px`, width: String(AVATAR_SIZE) },
	type: 'image',
});

const section = (content: readonly TemplateNode[], style = SPACING): TemplateNode => ({ attrs: { style }, content: [...content], type: 'section' });

const column = (content: readonly TemplateNode[]): TemplateNode => ({ content: [...content], type: 'columnsColumn' });

/** The column blocks for two or three columns. */
const COLUMNS_TYPES = { 2: 'twoColumns', 3: 'threeColumns' } as const;

const columns = (cells: readonly (readonly TemplateNode[])[]): TemplateNode => ({ content: cells.map(column), type: COLUMNS_TYPES[cells.length === 3 ? 3 : 2] });

/** The rows of a product grid: two or three products in one row, four in two rows of two. */
function productRows<Item>(products: readonly Item[]): (readonly Item[])[] {
	return products.length === 4 ? [products.slice(0, 2), products.slice(2)] : [products];
}

/** Builds each section from its validated content. */
const builders: { readonly [Key in SectionKey]: (content: SectionContent<Key>) => readonly TemplateNode[] } = {
	callToAction: content => [
		section(
			[heading(2, content.title, 'center'), ...(content.text === undefined ? [] : [paragraph([text(content.text)], MUTED, 'center')]), button(content.button, 'center')],
			`${SPACING};background-color:${token('surface')};border:1px solid ${token('border')};border-radius:${token('radius')}`
		),
	],
	hero: content => [
		section([
			...(content.image === undefined ? [] : [image(content.image)]),
			heading(1, content.title),
			paragraph([text(content.text)], BODY),
			...(content.button === undefined ? [] : [button(content.button)]),
		]),
	],
	legalFooter: content => {
		const links = (['unsubscribe', 'privacy', 'terms'] as const).flatMap(name => {
			const link = content[name];
			return link === undefined ? [] : [anchor(link.label, link.href ?? LEGAL_LINK_VARIABLES[name])];
		});
		return [
			section(
				[
					paragraph([text(content.notice)], MUTED, 'center'),
					...(content.address === undefined ? [] : [paragraph([text(content.address)], MUTED, 'center')]),
					paragraph(
						links.flatMap((link, index) => (index === 0 ? [link] : [text(LINK_SEPARATOR), link])),
						MUTED,
						'center'
					),
				],
				`${SPACING};border-top:1px solid ${token('border')}`
			),
		];
	},
	productGrid: content => [
		section([
			...(content.title === undefined ? [] : [heading(2, content.title, 'center')]),
			...productRows(content.products).map(row =>
				columns(
					row.map(product => [
						image(product.image),
						heading(3, product.name, 'center'),
						...(product.price === undefined ? [] : [paragraph([text(product.price, [{ type: 'bold' }])], BODY, 'center')]),
						button(product.link, 'center'),
					])
				)
			),
		]),
	],
	testimonial: content => [
		section([
			...(content.avatar === undefined ? [] : [avatar(content.avatar)]),
			paragraph([text(`“${content.quote}”`, [{ type: 'italic' }])], BODY, 'center'),
			paragraph([text(content.author, [{ type: 'bold' }])], BODY, 'center'),
			...(content.role === undefined ? [] : [paragraph([text(content.role)], MUTED, 'center')]),
		]),
	],
};

/**
 * Fills a section's slots and returns its blocks, ready to insert in a
 * document (e.g. with `editor.commands.insertContent` or into a document's
 * `content`). The content is validated against the section's slots
 * ({@link sectionSlotSchemas}); invalid content returns an `invalid_input`
 * error listing every problem.
 *
 * @example
 * ```ts
 * const result = fillSection({ content: { text: 'New colors, same fit.', title: 'Spring is here' }, key: 'hero' });
 * if (result.ok) document.content.push(...result.data);
 * ```
 *
 * @param input - The key of the section and the content of its slots.
 */
export function fillSection(input: SectionInput): RenderResult<readonly TemplateNode[]> {
	const parsed = sectionInputSchema.safeParse(input);
	if (!parsed.success) return failure(fromZodError('invalid_input', 'The content does not fit the slots of the section.', parsed.error));
	const { data } = parsed;
	switch (data.key) {
		case 'callToAction':
			return success(builders.callToAction(data.content));
		case 'hero':
			return success(builders.hero(data.content));
		case 'legalFooter':
			return success(builders.legalFooter(data.content));
		case 'productGrid':
			return success(builders.productGrid(data.content));
		case 'testimonial':
			return success(builders.testimonial(data.content));
	}
}

/** A brand variable that is the whole URL, e.g. `{{brand_privacy_url}}`. */
const BRAND_VARIABLE_URL_PATTERN = /^\s*\{\{\s*brand_[a-z0-9_]+\s*\}\}\s*$/;

/** Whether a node is text linking to a brand variable that is still unfilled. */
function isUnsetBrandLink(node: TemplateNode): boolean {
	return node.type === 'text' && (node.marks ?? []).some(mark => mark.type === 'link' && typeof mark.attrs?.href === 'string' && BRAND_VARIABLE_URL_PATTERN.test(mark.attrs.href));
}

/** Whether a node is the text between two links of the legal footer. */
const isSeparator = (node: TemplateNode) => node.type === 'text' && node.text === LINK_SEPARATOR && node.marks === undefined;

/** The children of a node without its unset brand links, nor the separators they leave at an edge or next to another separator. */
function withoutUnsetBrandLinks(content: readonly TemplateNode[]): TemplateNode[] {
	const kept: TemplateNode[] = [];
	for (const node of content) {
		if (isUnsetBrandLink(node)) continue;
		const previous = kept.at(-1);
		if (isSeparator(node) && (previous === undefined || isSeparator(previous))) continue;
		kept.push(node);
	}
	const last = kept.at(-1);
	return last !== undefined && isSeparator(last) ? kept.slice(0, -1) : kept;
}

/** A node with its unset brand links left out; `null` when it only held such links. */
function omitInNode(node: TemplateNode): TemplateNode | null {
	if (node.content === undefined) return node;
	const hadLinks = node.content.some(isUnsetBrandLink);
	const content = node.content.flatMap(child => {
		const kept = omitInNode(child);
		return kept === null ? [] : [kept];
	});
	const cleaned = hadLinks ? withoutUnsetBrandLinks(content) : content;
	return hadLinks && cleaned.length === 0 ? null : { ...node, content: cleaned };
}

/**
 * Leaves out the links whose URL is a brand variable the brand kit does not
 * fill (e.g. the privacy link of the legal footer when the brand kit has no
 * privacy URL), with the separator next to them; a paragraph left without
 * content is removed. Applied when rendering, after the brand and the values
 * filled the variables they have, so it follows the brand kit the template
 * renders with.
 *
 * @param document - A document whose brand variables are filled.
 */
export function omitUnsetBrandLinks(document: TemplateDocument): TemplateDocument {
	return {
		...document,
		content: document.content.flatMap(node => {
			const kept = omitInNode(node);
			return kept === null ? [] : [kept];
		}),
	};
}
