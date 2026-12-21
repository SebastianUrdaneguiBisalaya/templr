/**
 * The variables (placeholders) a template document uses, e.g. to ask for
 * their values in a preview.
 *
 * @module
 */

import { z } from 'zod';
import { BRAND_VARIABLE_PREFIX } from './brand';
import { HTML_NODE_TYPE, htmlOf, type TemplateDocument, type TemplateNode } from './document';

const variableAttributesSchema = z.object({
	fallback: z.string().nullable().catch(null),
	key: z.string().min(1),
});

const KEY = '[A-Za-z_][A-Za-z0-9_]*';

/**
 * A valid variable key: letters, digits and `_`, starting with a letter or `_`,
 * e.g. `name` or `first_name`.
 */
export const TEMPLATE_VARIABLE_KEY_PATTERN = new RegExp(`^${KEY}$`);

/**
 * A variable written as text, `{{ key }}`, with any spaces around the key. The
 * key is the first group. Global, to find every one in a text.
 *
 * @example
 * ```ts
 * [...'Hi {{ name }}!'.matchAll(TEMPLATE_VARIABLE_TEXT_PATTERN)][0]?.[1]; // 'name'
 * ```
 */
export const TEMPLATE_VARIABLE_TEXT_PATTERN = new RegExp(`\\{\\{\\s*(${KEY})\\s*\\}\\}`, 'g');

/**
 * The keys of the variables written as `{{ key }}` in the HTML of an HTML
 * block, once per use, in order; none for any other node.
 *
 * @param node - A node of a template document.
 */
export function listHtmlVariableKeys(node: TemplateNode): readonly string[] {
	if (node.type !== HTML_NODE_TYPE) return [];
	return [...htmlOf(node).matchAll(TEMPLATE_VARIABLE_TEXT_PATTERN)].flatMap(match => (match[1] === undefined ? [] : [match[1]]));
}

/** A variable key, validated with {@link TEMPLATE_VARIABLE_KEY_PATTERN}. */
export const templateVariableKeySchema = z.string().regex(TEMPLATE_VARIABLE_KEY_PATTERN, 'Use letters, digits and _, starting with a letter or _.');

/**
 * Lists the keys of the variables of a document that break
 * {@link TEMPLATE_VARIABLE_KEY_PATTERN}, once each, in document order.
 *
 * @param document - A template document.
 */
export function listInvalidVariableKeys(document: TemplateDocument): readonly string[] {
	const invalid = new Set<string>();
	const visit = (nodes: readonly TemplateNode[]) => {
		for (const node of nodes) {
			if (node.type === 'variable') {
				const key = node.attrs?.key;
				if (typeof key !== 'string') invalid.add(JSON.stringify(key ?? null));
				else if (!TEMPLATE_VARIABLE_KEY_PATTERN.test(key)) invalid.add(key);
			}
			if (node.content) visit(node.content);
		}
	};
	visit(document.content);
	return [...invalid];
}

/** A variable of a template document. */
export interface TemplateVariable {
	/** What renders when no value is passed, or `null` for nothing. */
	readonly fallback: string | null;
	/** The key its value is passed with. */
	readonly key: string;
}

/**
 * Lists the variables of a template document, once per key, in document
 * order: variable nodes and the `{{ key }}` written in HTML blocks. A key used
 * more than once keeps the fallback of its first variable node; a key only
 * used in HTML blocks has none. Variables without a valid key are left out.
 *
 * @example
 * ```ts
 * listTemplateVariables(document); // [{ key: 'name', fallback: 'there' }]
 * ```
 *
 * @param document - A validated template document.
 */
export function listTemplateVariables(document: TemplateDocument): readonly TemplateVariable[] {
	const variables = new Map<string, TemplateVariable>();
	/** Keys found only in HTML blocks so far: a later variable node gives them its fallback. */
	const htmlOnly = new Set<string>();
	const visit = (nodes: readonly TemplateNode[]) => {
		for (const node of nodes) {
			if (node.type === 'variable') {
				const attributes = variableAttributesSchema.safeParse(node.attrs ?? {});
				if (attributes.success && (!variables.has(attributes.data.key) || htmlOnly.has(attributes.data.key))) {
					variables.set(attributes.data.key, attributes.data);
					htmlOnly.delete(attributes.data.key);
				}
			}
			for (const key of listHtmlVariableKeys(node)) {
				if (variables.has(key)) continue;
				variables.set(key, { fallback: null, key });
				htmlOnly.add(key);
			}
			if (node.content) visit(node.content);
		}
	};
	visit(document.content);
	return [...variables.values()];
}

/** A variable of a template document, with how many times it is used. */
export interface TemplateVariableUsage extends TemplateVariable {
	/** How many times the document uses it. */
	readonly count: number;
}

/**
 * Lists the variables of a template document like
 * {@link listTemplateVariables}, with how many times each key is used.
 *
 * @example
 * ```ts
 * listTemplateVariableUsages(document); // [{ key: 'name', fallback: 'there', count: 2 }]
 * ```
 *
 * @param document - A validated template document.
 */
export function listTemplateVariableUsages(document: TemplateDocument): readonly TemplateVariableUsage[] {
	const counts = new Map<string, number>();
	const visit = (nodes: readonly TemplateNode[]) => {
		for (const node of nodes) {
			if (node.type === 'variable') {
				const attributes = variableAttributesSchema.safeParse(node.attrs ?? {});
				if (attributes.success) counts.set(attributes.data.key, (counts.get(attributes.data.key) ?? 0) + 1);
			}
			for (const key of listHtmlVariableKeys(node)) counts.set(key, (counts.get(key) ?? 0) + 1);
			if (node.content) visit(node.content);
		}
	};
	visit(document.content);
	return listTemplateVariables(document).map(variable => ({ ...variable, count: counts.get(variable.key) ?? 0 }));
}

/**
 * Turns the variables written as text (`{{ key }}`) into variable nodes, as the
 * editor holds them, so the template lists them and fills them when rendered.
 * Text keeps its marks (bold, link...) around each variable. Brand variables
 * (`{{brand_privacy_url}}`) stay text, since the brand kit fills them, and so
 * does code.
 *
 * @example
 * ```ts
 * variablesFromText([{ content: [{ text: 'Code: {{ code }}', type: 'text' }], type: 'paragraph' }]);
 * // [{ content: [{ text: 'Code: ', type: 'text' }, { attrs: { fallback: null, key: 'code' }, type: 'variable' }], type: 'paragraph' }]
 * ```
 *
 * @param nodes - The nodes of a document, or the content of one.
 */
export function variablesFromText(nodes: readonly TemplateNode[]): TemplateNode[] {
	return nodes.flatMap((node): TemplateNode[] => {
		if (node.type === 'text' && node.text !== undefined && !(node.marks ?? []).some(mark => mark.type === 'code')) return splitVariables(node);
		return node.content ? [{ ...node, content: variablesFromText(node.content) }] : [node];
	});
}

/** Splits a text node at its `{{ key }}` variables, each a variable node with the text's marks. */
function splitVariables(node: TemplateNode): TemplateNode[] {
	const text = node.text ?? '';
	const marks = node.marks === undefined ? {} : { marks: node.marks };
	const parts: TemplateNode[] = [];
	let last = 0;
	for (const match of text.matchAll(TEMPLATE_VARIABLE_TEXT_PATTERN)) {
		const key = match[1] ?? '';
		if (key.startsWith(BRAND_VARIABLE_PREFIX)) continue;
		if (match.index > last) parts.push({ ...marks, text: text.slice(last, match.index), type: 'text' });
		parts.push({ ...marks, attrs: { fallback: null, key }, type: 'variable' });
		last = match.index + match[0].length;
	}
	if (parts.length === 0) return [node];
	if (last < text.length) parts.push({ ...marks, text: text.slice(last), type: 'text' });
	return parts;
}
