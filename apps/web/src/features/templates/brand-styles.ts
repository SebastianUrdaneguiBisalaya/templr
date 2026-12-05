/**
 * Reads and writes brand token references (`var(--brand-<name>)`) in the
 * styles the editor stores: the inline `style` of a block and the email
 * styles (`@react-email/editor` theme panels) of the global content.
 *
 * @module
 */

import type { PanelGroup, PanelSectionId } from '@react-email/editor/plugins';
import { BRAND_TOKENS, type BrandTokenKind, type BrandTokenName } from '@templr/brand-kits/tokens';
import { brandTokenReference, referencedBrandToken } from '@templr/render/brand';

/** A style of a block that can take a token. */
export interface BlockTokenProperty {
	/** The CSS property, as the inline style writes it. */
	readonly css: string;
	/** The key of its label, under `templates.editor.brand.properties`. */
	readonly id: 'backgroundColor' | 'borderRadius' | 'color' | 'fontFamily';
	readonly kind: BrandTokenKind;
}

/** The styles of a block that can take a token, in the order the Properties tab shows them. */
export const BLOCK_TOKEN_PROPERTIES = [
	{ css: 'color', id: 'color', kind: 'color' },
	{ css: 'background-color', id: 'backgroundColor', kind: 'color' },
	{ css: 'font-family', id: 'fontFamily', kind: 'font' },
	{ css: 'border-radius', id: 'borderRadius', kind: 'size' },
] as const satisfies readonly BlockTokenProperty[];

/** An email style that can take a token: a property of one theme panel. */
export interface EmailTokenTarget {
	readonly component: NonNullable<PanelGroup['classReference']>;
	readonly group: PanelSectionId;
	/** The key of its label, under `templates.editor.brand.email`. */
	readonly id: 'background' | 'buttonBackground' | 'buttonRadius' | 'buttonText' | 'contentBackground' | 'contentWidth' | 'link' | 'text';
	readonly kind: BrandTokenKind;
	readonly prop: PanelGroup['inputs'][number]['prop'];
	/** The token the email style usually takes. */
	readonly token: BrandTokenName;
}

/** The email styles that can take a token, in the order the Properties tab shows them. */
export const EMAIL_TOKEN_TARGETS = [
	{ component: 'body', group: 'body', id: 'background', kind: 'color', prop: 'backgroundColor', token: 'background' },
	{ component: 'container', group: 'container', id: 'contentBackground', kind: 'color', prop: 'backgroundColor', token: 'surface' },
	{ component: 'container', group: 'container', id: 'text', kind: 'color', prop: 'color', token: 'text' },
	{ component: 'link', group: 'link', id: 'link', kind: 'color', prop: 'color', token: 'link' },
	{ component: 'button', group: 'button', id: 'buttonBackground', kind: 'color', prop: 'backgroundColor', token: 'button-background' },
	{ component: 'button', group: 'button', id: 'buttonText', kind: 'color', prop: 'color', token: 'button-text' },
	{ component: 'button', group: 'button', id: 'buttonRadius', kind: 'size', prop: 'borderRadius', token: 'radius' },
	{ component: 'container', group: 'container', id: 'contentWidth', kind: 'size', prop: 'width', token: 'content-width' },
] as const satisfies readonly EmailTokenTarget[];

/** The tokens of a kind, for its choices. */
export function tokensOfKind(kind: BrandTokenKind): readonly BrandTokenName[] {
	return BRAND_TOKENS.filter(token => token.kind === kind).map(token => token.name);
}

/** Whether a name is one of {@link BRAND_TOKENS}. */
export function isBrandTokenName(name: string | null): name is BrandTokenName {
	return BRAND_TOKENS.some(token => token.name === name);
}

/** The declarations of an inline style, `[property, value]`, in order. Semicolons inside parentheses do not split. */
function declarations(style: string): [string, string][] {
	const parts: string[] = [];
	let current = '';
	let depth = 0;
	for (const char of style) {
		if (char === '(') depth += 1;
		if (char === ')') depth -= 1;
		if (char === ';' && depth === 0) {
			parts.push(current);
			current = '';
		} else current += char;
	}
	parts.push(current);
	return parts.flatMap(part => {
		const separator = part.indexOf(':');
		if (separator === -1) return [];
		const property = part.slice(0, separator).trim().toLowerCase();
		const value = part.slice(separator + 1).trim();
		return property === '' || value === '' ? [] : [[property, value]];
	});
}

/**
 * The token a property of an inline style references, or `null`.
 *
 * @param style - The inline style of a block.
 * @param css - The CSS property, e.g. `color`.
 */
export function readStyleToken(style: string, css: string): BrandTokenName | null {
	const value = declarations(style).find(([property]) => property === css)?.[1];
	const token = value === undefined ? null : referencedBrandToken(value);
	return isBrandTokenName(token) ? token : null;
}

/**
 * Sets a property of an inline style to a token reference, or removes it.
 *
 * @example
 * ```ts
 * writeStyleToken('padding:8px', 'color', 'primary'); // 'padding:8px;color:var(--brand-primary)'
 * ```
 *
 * @param style - The inline style of a block.
 * @param css - The CSS property, e.g. `color`.
 * @param token - The token, or `null` to remove the property.
 */
export function writeStyleToken(style: string, css: string, token: BrandTokenName | null): string {
	const rest = declarations(style).filter(([property]) => property !== css);
	const next = token === null ? rest : [...rest, [css, brandTokenReference(token)]];
	return next.map(([property, value]) => `${property}:${value}`).join(';');
}

/** The input of a target in the panels, if it has one. */
function inputOf(panels: readonly PanelGroup[], target: EmailTokenTarget) {
	return panels.find(group => group.id === target.group)?.inputs.find(input => input.prop === target.prop && (input.classReference ?? target.component) === target.component);
}

/**
 * The token an email style references, or `null`.
 *
 * @param panels - The email styles (`getEmailTheming(editor).styles`).
 * @param target - The email style.
 */
export function readPanelToken(panels: readonly PanelGroup[], target: EmailTokenTarget): BrandTokenName | null {
	const value = inputOf(panels, target)?.value;
	const token = typeof value === 'string' ? referencedBrandToken(value) : null;
	return isBrandTokenName(token) ? token : null;
}

/**
 * Sets an email style to a token reference, or back to the theme's value.
 *
 * @param panels - The email styles (`getEmailTheming(editor).styles`).
 * @param defaults - The panels of the theme, for the value to go back to.
 * @param target - The email style.
 * @param token - The token, or `null` for the theme's value.
 * @returns The new panels, to store with `setGlobalStyles`.
 */
export function writePanelToken(panels: readonly PanelGroup[], defaults: readonly PanelGroup[], target: EmailTokenTarget, token: BrandTokenName | null): PanelGroup[] {
	const fallback = inputOf(defaults, target)?.value;
	const value = token === null ? fallback : brandTokenReference(token);
	const groups = panels.some(group => group.id === target.group) ? [...panels] : [...panels, ...defaults.filter(group => group.id === target.group)];
	return groups.map(group => {
		if (group.id !== target.group) return group;
		const matches = (input: PanelGroup['inputs'][number]) => input.prop === target.prop && (input.classReference ?? target.component) === target.component;
		const inputs = group.inputs.some(matches)
			? group.inputs.map(input => (matches(input) ? { ...input, value } : input))
			: [...group.inputs, { classReference: target.component, label: target.prop, prop: target.prop, type: 'text' as const, value }];
		return { ...group, inputs };
	});
}
