import { describe, expect, test } from 'bun:test';
import { renderTemplate } from './render';

const paragraph = (style: string) => ({ attrs: { style }, content: [{ text: 'Hi', type: 'text' }], type: 'paragraph' });
const column = { content: [paragraph('')], type: 'columnsColumn' };

async function html(...blocks: readonly object[]) {
	const result = await renderTemplate({ document: { content: [{ content: JSON.parse(JSON.stringify(blocks)), type: 'container' }], type: 'doc' } });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('responsive and dark email HTML', () => {
	test('stacks columns on narrow screens', async () => {
		expect(await html({ content: [column, column], type: 'twoColumns' })).toContain('@media only screen and (max-width:600px)');
		expect(await html(paragraph(''))).not.toContain('max-width:600px){td');
	});

	test('moves the dark colors of a block into a class and its rules', async () => {
		const output = await html({ attrs: { style: 'background-color:#ffffff;-tplr-dark-background-color:#111111;-tplr-dark-color:#eeeeee' }, content: [paragraph('')], type: 'section' });
		expect(output).toContain('class="tplr-dk-1"');
		expect(output).toContain('.tplr-dk-1.tplr-dk-1{background-color:#111111 !important;color:#eeeeee !important');
		expect(output).not.toContain('-tplr-dark-');
	});

	test('drops dark colors that are not hex colors', async () => {
		const output = await html(paragraph('-tplr-dark-color:red}body{display:none'));
		expect(output).not.toContain('display:none');
	});

	test('loads the web fonts the styles name', async () => {
		expect(await html(paragraph("font-family:'Playfair Display',Georgia,serif"))).toContain('fonts.googleapis.com/css2?family=Playfair+Display');
		expect(await html(paragraph('font-family:Georgia,serif'))).not.toContain('fonts.googleapis');
	});
});
