import { describe, expect, test } from 'bun:test';
import { htmlForColorMode, INVERTED_FRAME_FILTER } from './color-modes';

const EMAIL =
	'<html><head><style>@media (prefers-color-scheme: dark) { p { color: #fff } } @media screen and (PREFERS-COLOR-SCHEME:light) { p { color: #000 } }</style></head><body><p>Hi</p><img src="a.png"></body></html>';

describe('htmlForColorMode', () => {
	test('applies only the light styles in light mode, whatever the system uses', () => {
		const html = htmlForColorMode(EMAIL, 'light');

		expect(html).toContain('@media (max-width: -1px) { p { color: #fff } }');
		expect(html).toContain('@media screen and (min-width: 0px) { p { color: #000 } }');
		expect(html).toContain('<style data-templr-preview>:root{color-scheme:light}</style></head>');
	});

	test('always applies the dark styles and never the light-only ones in dark mode', () => {
		const html = htmlForColorMode(EMAIL, 'dark');

		expect(html).not.toMatch(/prefers-color-scheme/i);
		expect(html).toContain('@media (min-width: 0px) { p { color: #fff } }');
		expect(html).toContain('@media screen and (max-width: -1px) { p { color: #000 } }');
		expect(html).not.toContain('color-scheme:dark');
	});

	test('uses a dark color scheme in dark mode when the email declares support for it', () => {
		const email = '<html><head><meta name="color-scheme" content="light dark"></head><body></body></html>';

		expect(htmlForColorMode(email, 'dark')).toContain('<style data-templr-preview>:root{color-scheme:dark}</style></head>');
	});

	test('inverts the images back in inverted mode, so only the rest of the email is inverted', () => {
		const html = htmlForColorMode(EMAIL, 'inverted');

		expect(html).toContain(`<style data-templr-preview>:root{color-scheme:light}img{filter:${INVERTED_FRAME_FILTER}}</style></head>`);
		expect(html).toContain('@media (max-width: -1px) { p { color: #fff } }');
		expect(htmlForColorMode('<p>No head</p>', 'inverted')).toStartWith('<style data-templr-preview>');
	});
});
