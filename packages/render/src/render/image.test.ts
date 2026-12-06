import { expect, test } from 'bun:test';
import { renderTemplate } from './render';

test('renders the image sizes the inspector writes as numbers', async () => {
	const image = { attrs: { height: '', src: 'https://example.com/logo.png', width: 24 }, type: 'image' };
	const result = await renderTemplate({ document: { content: [image], type: 'doc' } });
	expect(result.ok && result.data.html).toContain('width="24"');
});
