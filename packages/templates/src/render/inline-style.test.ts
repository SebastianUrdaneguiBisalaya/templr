import { describe, expect, test } from 'bun:test';
import { inlineStyleToObject } from './extensions';

describe('inlineStyleToObject', () => {
	test('parses declarations into camelCase properties', () => {
		expect(inlineStyleToObject('border-radius: 32px; padding-top:8px;')).toEqual({ borderRadius: '32px', paddingTop: '8px' });
	});

	test('keeps semicolons inside parentheses and skips empty declarations', () => {
		expect(inlineStyleToObject('background-image:url(data:image/png;base64,AA);color:;;width')).toEqual({ backgroundImage: 'url(data:image/png;base64,AA)' });
	});

	test('returns an empty object for an empty style', () => {
		expect(inlineStyleToObject('')).toEqual({});
	});
});
