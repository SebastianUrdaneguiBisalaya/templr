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
