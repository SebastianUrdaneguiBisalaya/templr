import { describe, expect, test } from 'bun:test';
import { savedTemplateDocumentSchema } from '../manage/schemas';
import type { TemplateDocument, TemplateNode } from './document';
import { renderTemplate } from './render';
import { MAX_SOCIAL_ICON_SIZE, SOCIAL_NODE_TYPE, socialIconPath } from './social';

type Attributes = NonNullable<TemplateNode['attrs']>;

const social = (attrs: Attributes): TemplateNode => ({ attrs, type: SOCIAL_NODE_TYPE });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

async function render(document: TemplateDocument) {
	const result = await renderTemplate({ document, publicUrl: 'https://templr.test/' });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('social block', () => {
	test('renders a linked PNG icon of the instance per network, in order', async () => {
		const html = await render(
			doc(
				social({
					links: [
						{ network: 'github', url: 'https://github.com/templr' },
						{ network: 'x', url: 'https://x.com/templr' },
					],
					size: 24,
					style: 'black',
				})
			)
		);

		expect(html).toMatch(/<a href="https:\/\/github\.com\/templr"[^>]*><img alt="GitHub" height="24" src="https:\/\/templr\.test\/social\/black\/github\.png"/);
		expect(html.indexOf('/social/black/github.png')).toBeLessThan(html.indexOf('/social/black/x.png'));
		expect(html).toContain('width:24px');
	});

	test('uses the color icons, the default size and centered alignment by default', async () => {
		const html = await render(doc(social({ links: [{ network: 'youtube', url: 'https://youtube.com/@templr' }] })));

		expect(html).toContain('src="https://templr.test/social/color/youtube.png"');
		expect(html).toContain('height="32"');
		expect(html).toContain('align="center"');
	});

	test('aligns the icons', async () => {
		expect(await render(doc(social({ alignment: 'right', links: [{ network: 'discord', url: 'https://discord.gg/templr' }] })))).toContain('align="right"');
	});

	test('leaves out links without a URL, and renders nothing without any', async () => {
		const html = await render(doc(social({ links: [{ network: 'reddit', url: '' }] }), { content: [{ text: 'After', type: 'text' }], type: 'paragraph' }));

		expect(html).not.toContain('/social/');
		expect(html).toContain('After');
	});

	test('rejects unknown networks, non-web URLs, sizes out of range and unknown styles when saving', () => {
		const link = { network: 'github', url: 'https://github.com/templr' };
		expect(savedTemplateDocumentSchema.safeParse(doc(social({ links: [link] }))).success).toBe(true);
		const invalid: Attributes[] = [
			{ links: [{ network: 'myspace', url: 'https://myspace.com/templr' }] },
			{ links: [{ network: 'github', url: 'javascript:alert(1)' }] },
			{ links: [link], size: MAX_SOCIAL_ICON_SIZE + 1 },
			{ links: [link], style: 'neon' },
		];
		for (const attrs of invalid) {
			expect(savedTemplateDocumentSchema.safeParse(doc(social(attrs))).success).toBe(false);
		}
	});

	test('reports an invalid block as invalid_document when rendering', async () => {
		const result = await renderTemplate({ document: doc(social({ links: [{ network: 'github', url: 'ftp://github.com' }] })) });

		expect(!result.ok && result.error.code).toBe('invalid_document');
	});
});

describe('socialIconPath', () => {
	test('builds the path of an icon served by the instance', () => {
		expect(socialIconPath('linkedin', 'white')).toBe('/social/white/linkedin.png');
	});
});
