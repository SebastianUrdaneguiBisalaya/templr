import { describe, expect, test } from 'bun:test';
import { BRAND_TOKEN_REFERENCE_PATTERN, templateBrandSchema } from './brand';
import type { TemplateNode } from './document';
import { renderTemplate } from './render';
import { fillSection, SECTION_KEYS, SECTIONS, type SectionInput, type SectionKey } from './sections';

const image = { alt: 'Photo', src: 'https://cdn.acme.test/photo.png' };
const product = (name: string) => ({ image, link: { href: `https://acme.test/${name}`, label: 'Buy now' }, name, price: '$49' });

/** Every section with all of its slots filled. */
const FULL: readonly SectionInput[] = [
	{ content: { button: { href: 'https://acme.test/spring', label: 'Shop now' }, image, text: 'New colors, same fit.', title: 'Spring is here' }, key: 'hero' },
	{ content: { button: { href: 'https://acme.test/join', label: 'Join' }, text: 'It takes a minute.', title: 'Join the club' }, key: 'callToAction' },
	{ content: { products: [product('shirt'), product('hat'), product('bag')], title: 'Best sellers' }, key: 'productGrid' },
	{ content: { author: 'John Doe', avatar: image, quote: 'Best purchase of the year.', role: 'CEO at Acme' }, key: 'testimonial' },
	{
		content: {
			address: '1 Main St, Springfield',
			notice: '© 2026 Acme. All rights reserved.',
			privacy: { label: 'Privacy' },
			terms: { label: 'Terms' },
			unsubscribe: { label: 'Unsubscribe' },
		},
		key: 'legalFooter',
	},
];

/** Texts of {@link FULL} each section shows. */
const SHOWN: Readonly<Record<SectionKey, readonly string[]>> = {
	callToAction: ['Join the club', 'It takes a minute.', 'href="https://acme.test/join"'],
	hero: ['Spring is here', 'New colors, same fit.', 'Shop now', 'src="https://cdn.acme.test/photo.png"'],
	legalFooter: ['All rights reserved.', '1 Main St, Springfield', 'Unsubscribe', 'href="https://acme.test/terms"'],
	productGrid: ['Best sellers', 'shirt', 'bag', '$49', 'href="https://acme.test/hat"'],
	testimonial: ['Best purchase of the year.', 'John Doe', 'CEO at Acme'],
};

const brand = templateBrandSchema.parse({
	tokens: {
		background: '#fafafa',
		border: '#e4e4e7',
		'button-background': '#ff0055',
		'button-text': '#ffffff',
		'font-body': 'Arial, sans-serif',
		'font-heading': 'Georgia, serif',
		link: '#0055ff',
		'muted-text': '#71717a',
		radius: '6px',
		spacing: '24px',
		surface: '#f4f4f5',
		text: '#18181b',
	},
	variables: { brand_privacy_url: 'https://acme.test/privacy', brand_terms_url: 'https://acme.test/terms', brand_unsubscribe_url: 'https://acme.test/unsubscribe' },
});

function fill(input: SectionInput): readonly TemplateNode[] {
	const result = fillSection(input);
	if (!result.ok) throw result.error;
	return result.data;
}

async function render(nodes: readonly TemplateNode[]) {
	const result = await renderTemplate({ brand, document: { content: [...nodes], type: 'doc' } });
	if (!result.ok) throw result.error;
	return result.data.html;
}

/** Every inline style of the blocks and their marks. */
function styles(nodes: readonly TemplateNode[]): string[] {
	return nodes.flatMap(node => [
		...(typeof node.attrs?.style === 'string' ? [node.attrs.style] : []),
		...(node.marks ?? []).flatMap(mark => (typeof mark.attrs?.style === 'string' ? [mark.attrs.style] : [])),
		...styles(node.content ?? []),
	]);
}

describe('SECTIONS', () => {
	test('describes every section, in the order of the keys', () => {
		expect(SECTIONS.map(section => section.key)).toEqual([...SECTION_KEYS]);
		for (const section of SECTIONS) expect(section.description.length).toBeGreaterThan(20);
	});

	test('gives every section with all of its slots a sample', () => {
		expect(FULL.map(input => input.key).sort()).toEqual([...SECTION_KEYS].sort());
	});
});

describe('fillSection', () => {
	test.each(FULL.map(input => [input.key, input] as const))('renders the %s section with its content and the brand', async (_, input) => {
		const html = await render(fill(input));

		for (const shown of SHOWN[input.key]) expect(html).toContain(shown);
		expect(html).not.toContain('--brand-');
	});

	test.each(FULL.map(input => [input.key, input] as const))('styles the %s section with brand tokens only', (_, input) => {
		const css = styles(fill(input)).join(';');

		expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
		for (const declaration of css.split(';').filter(item => /^\s*(color|background-color|font-family)\s*:/.test(item))) {
			expect(declaration).toMatch(/:\s*var\(--brand-[a-z-]+\)\s*$/);
		}
		expect([...css.matchAll(BRAND_TOKEN_REFERENCE_PATTERN)].length).toBeGreaterThan(0);
	});

	test('links the legal footer to the brand kit when no URL is given, and to the given URL otherwise', async () => {
		const html = await render(
			fill({ content: { notice: '© Acme', privacy: { href: 'https://other.test/privacy', label: 'Privacy' }, unsubscribe: { label: 'Unsubscribe' } }, key: 'legalFooter' })
		);

		expect(html).toContain('href="https://acme.test/unsubscribe"');
		expect(html).toContain('href="https://other.test/privacy"');
		expect(html).not.toContain('acme.test/privacy');
		expect(html).not.toContain('acme.test/terms');
	});

	test('leaves out the legal links the brand kit has no URL for, with their separator', async () => {
		const footer = fill({ content: { notice: '© Acme', privacy: { label: 'Privacy' }, terms: { label: 'Terms' }, unsubscribe: { label: 'Unsubscribe' } }, key: 'legalFooter' });
		const result = await renderTemplate({ brand: { variables: { brand_terms_url: 'https://acme.test/terms' } }, document: { content: [...footer], type: 'doc' } });
		if (!result.ok) throw result.error;

		expect(result.data.html).not.toContain('Unsubscribe');
		expect(result.data.html).not.toContain('Privacy');
		expect(result.data.html).not.toContain('{{brand_');
		expect(result.data.html).not.toContain('·');
		expect(result.data.html).toContain('href="https://acme.test/terms"');
	});

	test('keeps the separator between the legal links that remain, and a legal link filled by the values', async () => {
		const footer = fill({ content: { notice: '© Acme', privacy: { label: 'Privacy' }, terms: { label: 'Terms' }, unsubscribe: { label: 'Unsubscribe' } }, key: 'legalFooter' });
		const result = await renderTemplate({
			document: { content: [...footer], type: 'doc' },
			values: { brand_terms_url: 'https://acme.test/terms', brand_unsubscribe_url: 'https://acme.test/unsubscribe' },
		});
		if (!result.ok) throw result.error;

		expect(result.data.html).not.toContain('Privacy');
		expect(result.data.html.match(/·/g)).toHaveLength(1);
		expect(result.data.html).toContain('href="https://acme.test/unsubscribe"');
	});

	test('removes the legal links paragraph when the brand kit has none of their URLs', async () => {
		const footer = fill({ content: { notice: '© Acme', unsubscribe: { label: 'Unsubscribe' } }, key: 'legalFooter' });
		const result = await renderTemplate({ document: { content: [...footer], type: 'doc' } });
		if (!result.ok) throw result.error;

		expect(result.data.html).toContain('© Acme');
		expect(result.data.html).not.toContain('Unsubscribe');
		expect(result.data.html.match(/<p\b/g)).toHaveLength(1);
	});

	test('shows two or three products in one row and four in two rows of two', () => {
		const rows = (count: number) => {
			const [grid] = fill({ content: { products: Array.from({ length: count }, (_, index) => product(`p${index}`)) }, key: 'productGrid' });
			return (grid?.content ?? []).map(row => row.type);
		};

		expect(rows(2)).toEqual(['twoColumns']);
		expect(rows(3)).toEqual(['threeColumns']);
		expect(rows(4)).toEqual(['twoColumns', 'twoColumns']);
	});

	test('leaves out the optional slots that are not given', () => {
		const [hero] = fill({ content: { text: 'Text', title: 'Title' }, key: 'hero' });

		expect(hero?.content?.map(node => node.type)).toEqual(['heading', 'paragraph']);
	});

	test('reports every problem of content that does not fit the slots', () => {
		const result = fillSection({ content: { products: [product('only')], title: '' }, key: 'productGrid' });

		expect(result.ok).toBeFalse();
		expect(result.error?.code).toBe('invalid_input');
		expect(result.error?.issues).toHaveLength(2);
	});
});
