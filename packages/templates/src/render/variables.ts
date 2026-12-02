/**
 * The variables (placeholders) a template document uses, e.g. to ask for
 * their values in a preview.
 *
 * @module
 */

import { z } from 'zod';
import type { TemplateDocument, TemplateNode } from './document';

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
 * order. A key used more than once keeps its first fallback. Variables
 * without a valid key are left out.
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
	const visit = (nodes: readonly TemplateNode[]) => {
		for (const node of nodes) {
			if (node.type === 'variable') {
				const attributes = variableAttributesSchema.safeParse(node.attrs ?? {});
				if (attributes.success && !variables.has(attributes.data.key)) variables.set(attributes.data.key, attributes.data);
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
			if (node.content) visit(node.content);
		}
	};
	visit(document.content);
	return listTemplateVariables(document).map(variable => ({ ...variable, count: counts.get(variable.key) ?? 0 }));
}
