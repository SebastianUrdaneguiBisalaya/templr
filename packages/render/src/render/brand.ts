/**
 * Brand tokens: values of a workspace's brand kit (colors, fonts, radius…)
 * that a template references by name instead of hard-coding them. A reference
 * is a CSS custom property, `var(--brand-<name>)` (optionally with a fallback,
 * `var(--brand-primary, #000000)`), written in any style value of the
 * document: the inline `style` of a block, the email styles of the global
 * content or the CSS of an HTML block. The editor defines the properties, so
 * the canvas shows them live; email clients do not support `var()`, so the
 * render replaces each reference with its value.
 *
 * The brand also carries variables (the legal links, `{{brand_privacy_url}}`)
 * and social links, which a social block can use instead of its own. Pure, so
 * the editor and the server share it; the brand kit itself (`@templr/brand-kits`)
 * builds the brand.
 *
 * @module
 */

import { z } from 'zod';
import type { TemplateDocument, TemplateNode, templateAttributeValueSchema } from './document';
import { MAX_SOCIAL_LINKS, socialLinkSchema } from './social';

/** The prefix of the CSS custom property of a token: `--brand-primary`. */
export const BRAND_TOKEN_PREFIX = '--brand-';

/** The prefix of the variables a brand fills in, e.g. `brand_privacy_url`. */
export const BRAND_VARIABLE_PREFIX = 'brand_';

/** A token name: lower case letters, digits and `-`, e.g. `primary` or `font-heading`. */
export const brandTokenNameSchema = z.string().regex(/^[a-z][a-z0-9-]*$/);

/**
 * A token value: CSS that goes inside a declaration, so it cannot end it
 * (`;`), open or close a rule (`{`, `}`) or a tag (`<`, `>`).
 */
export const brandTokenValueSchema = z
	.string()
	.max(500)
	.regex(/^[^;{}<>\\]*$/, { error: 'A token value cannot contain ; { } < > or \\.' });

/** A brand variable key: {@link BRAND_VARIABLE_PREFIX} and letters, digits or `_`. */
export const brandVariableKeySchema = z.string().regex(/^brand_[a-z0-9_]+$/);

/** What a template is rendered with: the token values, the brand variables and the social links. */
export const templateBrandSchema = z.strictObject({
	/** Social links a social block uses when it is set to the brand's links. */
	socialLinks: z
		.array(socialLinkSchema)
		.max(MAX_SOCIAL_LINKS)
		.default(() => []),
	/** Token values by name, e.g. `{ primary: '#18181b' }`. */
	tokens: z.record(brandTokenNameSchema, brandTokenValueSchema).default(() => ({})),
	/** Variable values by key, e.g. `{ brand_privacy_url: 'https://…' }`. */
	variables: z.record(brandVariableKeySchema, z.string()).default(() => ({})),
});

/** A brand, as validated. */
export type TemplateBrand = z.output<typeof templateBrandSchema>;

/** A brand to render with. */
export type TemplateBrandInput = z.input<typeof templateBrandSchema>;

/**
 * A token reference: `var(--brand-<name>)` or `var(--brand-<name>, <fallback>)`.
 * The name is the first group and the fallback, when there is one, the second.
 */
export const BRAND_TOKEN_REFERENCE_PATTERN = /var\(\s*--brand-([a-z][a-z0-9-]*)\s*(?:,\s*([^()]*?)\s*)?\)/g;

/** A brand variable written as text, `{{ brand_x }}`; the key is the first group. */
const BRAND_VARIABLE_TEXT_PATTERN = /\{\{\s*(brand_[a-z0-9_]+)\s*\}\}/g;

/**
 * The reference to a token, as stored in the document.
 *
 * @example
 * ```ts
 * brandTokenReference('primary'); // 'var(--brand-primary)'
 * ```
 *
 * @param name - The token name.
 */
export function brandTokenReference(name: string): string {
	return `var(${BRAND_TOKEN_PREFIX}${name})`;
}

/**
 * The token a value references when it is exactly one reference, e.g. the
 * color of a block set to a token; `null` for any other value.
 *
 * @param value - A style value.
 */
export function referencedBrandToken(value: string): string | null {
	const match = /^\s*var\(\s*--brand-([a-z][a-z0-9-]*)\s*(?:,[^()]*)?\)\s*$/.exec(value);
	return match?.[1] ?? null;
}

/**
 * Replaces the token references and brand variables of a text. A reference to
 * a token the brand lacks takes its fallback, or stays as it is without one.
 * A brand variable the brand lacks stays as it is, so the variable values
 * can still fill it.
 *
 * @example
 * ```ts
 * resolveBrandText('color:var(--brand-primary)', brand); // 'color:#18181b'
 * ```
 *
 * @param text - A style value, a URL or HTML.
 * @param brand - The brand.
 */
export function resolveBrandText(text: string, brand: TemplateBrand): string {
	if (!text.includes('--brand-') && !text.includes('brand_')) return text;
	return text
		.replace(BRAND_TOKEN_REFERENCE_PATTERN, (reference, name: string, fallback: string | undefined) =>
			Object.hasOwn(brand.tokens, name) ? (brand.tokens[name] ?? reference) : (fallback ?? reference)
		)
		.replace(BRAND_VARIABLE_TEXT_PATTERN, (variable, key: string) => (Object.hasOwn(brand.variables, key) ? (brand.variables[key] ?? variable) : variable));
}

/** A JSON value of an attribute. */
type AttributeValue = z.output<typeof templateAttributeValueSchema>;

/** A JSON value of an attribute, with every text resolved. */
function resolveValue(value: AttributeValue, brand: TemplateBrand): AttributeValue {
	if (typeof value === 'string') return resolveBrandText(value, brand);
	if (Array.isArray(value)) return value.map(item => resolveValue(item, brand));
	if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveValue(item, brand)]));
	return value;
}

/** A node with the texts of its attributes, its marks' and its children's resolved. */
function resolveNode(node: TemplateNode, brand: TemplateBrand): TemplateNode {
	return {
		...node,
		...(node.attrs === undefined ? {} : { attrs: Object.fromEntries(Object.entries(node.attrs).map(([key, value]) => [key, resolveValue(value, brand)])) }),
		...(node.content === undefined ? {} : { content: node.content.map(child => resolveNode(child, brand)) }),
		...(node.marks === undefined
			? {}
			: {
					marks: node.marks.map(mark =>
						mark.attrs === undefined ? mark : { ...mark, attrs: Object.fromEntries(Object.entries(mark.attrs).map(([key, value]) => [key, resolveValue(value, brand)])) }
					),
				}),
	};
}

/**
 * Applies a brand to a document: every attribute (block styles, the email
 * styles of the global content, link and button URLs, HTML blocks) gets its
 * token references and brand variables replaced ({@link resolveBrandText}).
 * The text of the email is left as it is; its variables are filled when it
 * renders.
 *
 * @param document - A template document.
 * @param brand - The brand.
 */
export function applyBrand(document: TemplateDocument, brand: TemplateBrand): TemplateDocument {
	return { ...document, content: document.content.map(node => resolveNode(node, brand)) };
}

/**
 * The CSS custom properties of the brand's tokens, e.g. for the editor's
 * canvas, so token references show their values while editing.
 *
 * @example
 * ```ts
 * brandTokenProperties({ primary: '#18181b' }); // { '--brand-primary': '#18181b' }
 * ```
 *
 * @param tokens - The token values by name.
 */
export function brandTokenProperties(tokens: TemplateBrand['tokens']): Record<string, string> {
	return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`${BRAND_TOKEN_PREFIX}${name}`, value]));
}
