import { describe, expect, test } from 'bun:test';
import { referencedBrandToken, resolveBrandText, templateBrandSchema } from './brand';
import type { TemplateDocument, TemplateNode } from './document';
import { type RenderTemplateInput, renderTemplate } from './render';
import { SOCIAL_NODE_TYPE } from './social';

const brand = templateBrandSchema.parse({
	socialLinks: [{ network: 'github', url: 'https://github.com/acme' }],
	tokens: { 'font-heading': "Georgia, 'Times New Roman', serif", primary: '#ff0055', radius: '6px' },
	variables: { brand_privacy_url: 'https://acme.test/privacy' },
});

const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });
const paragraph = (style: string, text = 'Hello'): TemplateNode => ({ attrs: { style }, content: [{ text, type: 'text' }], type: 'paragraph' });

async function render(input: RenderTemplateInput) {
	const result = await renderTemplate(input);
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('resolveBrandText', () => {
	test('replaces token references with their values', () => {
		expect(resolveBrandText('color:var(--brand-primary);border-radius:var( --brand-radius )', brand)).toBe('color:#ff0055;border-radius:6px');
	});

	test('uses the fallback of an unknown token, or keeps the reference without one', () => {
		expect(resolveBrandText('color:var(--brand-accent, #000000)', brand)).toBe('color:#000000');
		expect(resolveBrandText('color:var(--brand-accent)', brand)).toBe('color:var(--brand-accent)');
	});

	test('fills brand variables and keeps unknown ones', () => {
		expect(resolveBrandText('{{ brand_privacy_url }} {{brand_terms_url}}', brand)).toBe('https://acme.test/privacy {{brand_terms_url}}');
	});
});

describe('referencedBrandToken', () => {
	test('names the token of a value that is exactly one reference', () => {
		expect(referencedBrandToken('var(--brand-primary)')).toBe('primary');
		expect(referencedBrandToken('var(--brand-primary, #000)')).toBe('primary');
		expect(referencedBrandToken('#ff0055')).toBeNull();
		expect(referencedBrandToken('1px solid var(--brand-border)')).toBeNull();
	});
});

describe('templateBrandSchema', () => {
	test('rejects token values that could leave a declaration', () => {
		expect(templateBrandSchema.safeParse({ tokens: { primary: 'red;background:url(x)' } }).success).toBe(false);
		expect(templateBrandSchema.safeParse({ tokens: { primary: 'red}</style>' } }).success).toBe(false);
	});
});

describe('renderTemplate with a brand', () => {
	test('renders block styles with the token values', async () => {
		const html = await render({ brand, document: doc(paragraph('color:var(--brand-primary);font-family:var(--brand-font-heading)')) });

		expect(html).toContain('color:#ff0055');
		expect(html).toContain('font-family:Georgia, &#x27;Times New Roman&#x27;, serif');
		expect(html).not.toContain('--brand-');
	});

	test('fills brand variables in link URLs and text, and lets given values override them', async () => {
		const link: TemplateNode = {
			content: [{ marks: [{ attrs: { href: '{{brand_privacy_url}}' }, type: 'link' }], text: 'Privacy', type: 'text' }],
			type: 'paragraph',
		};
		const variable: TemplateNode = { content: [{ attrs: { fallback: null, key: 'brand_privacy_url' }, type: 'variable' }], type: 'paragraph' };

		expect(await render({ brand, document: doc(link, variable) })).toContain('href="https://acme.test/privacy"');
		const overridden = await render({ brand, document: doc(link, variable), values: { brand_privacy_url: 'https://other.test' } });
		expect(overridden).toContain('href="https://other.test"');
		expect(overridden).not.toContain('acme.test');
	});

	test('shows the brand social links in social blocks set to them', async () => {
		const social: TemplateNode = { attrs: { brandLinks: true, links: [{ network: 'x', url: 'https://x.com/own' }] }, type: SOCIAL_NODE_TYPE };
		const html = await render({ brand, document: doc(social), publicUrl: 'https://templr.test' });

		expect(html).toContain('href="https://github.com/acme"');
		expect(html).not.toContain('x.com/own');
	});

	test('renders documents without references the same with or without a brand', async () => {
		const document = doc(paragraph('color:#123456'));
		expect(await render({ brand, document })).toBe(await render({ document }));
	});
});
