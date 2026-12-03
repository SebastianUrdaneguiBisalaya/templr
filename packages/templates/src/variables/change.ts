/**
 * Renaming a variable of a template document or changing its fallback, at
 * every occurrence.
 *
 * @module
 */

import { HTML_NODE_TYPE, htmlOf, type TemplateDocument, type TemplateNode } from '@templr/render/document';
import { listTemplateVariableUsages, TEMPLATE_VARIABLE_TEXT_PATTERN, type TemplateVariable } from '@templr/render/variables';
import { failure, fromZodError, success, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';
import { type TemplateVariableChange, templateVariableChangeSchema } from './schemas';

/** A document after a variable change, with the changed variable. */
export interface ChangedTemplateVariable {
	/** The document with every occurrence changed. */
	readonly document: TemplateDocument;
	/** The variable as it is now: its fallback is the new one, or the first occurrence's when unchanged. */
	readonly variable: TemplateVariable;
}

/**
 * Renames a variable, changes its fallback or both, at every occurrence of
 * its key. Other attributes of the variable nodes are kept. A rename also
 * renames the `{{ key }}` written in HTML blocks, which have no fallback.
 * Pure: the given document is not changed.
 *
 * @example
 * ```ts
 * const changed = changeTemplateVariable(document, 'name', { key: 'first_name', fallback: 'there' });
 * if (changed.ok) save(changed.data.document);
 * ```
 *
 * @param document - A validated template document.
 * @param key - The key of the variable to change.
 * @param change - The new key, the new fallback or both ({@link templateVariableChangeSchema}).
 * @returns The changed document and variable, `not_found` when the document has no variable with that key, `invalid_input` for an invalid change, or `conflict` when another variable already has the new key.
 */
export function changeTemplateVariable(document: TemplateDocument, key: string, change: TemplateVariableChange): TemplatesResult<ChangedTemplateVariable> {
	const parsed = templateVariableChangeSchema.safeParse(change);
	if (!parsed.success) return failure(fromZodError('invalid_input', 'The variable change is invalid.', parsed.error));

	const usages = listTemplateVariableUsages(document);
	const current = usages.find(variable => variable.key === key);
	if (current === undefined) return failure(new TemplatesError('not_found', 'Variable not found.'));

	const nextKey = parsed.data.key ?? key;
	if (nextKey !== key && usages.some(variable => variable.key === nextKey)) {
		return failure(new TemplatesError('conflict', `Another variable already has the key "${nextKey}".`));
	}

	const { fallback } = parsed.data;
	const renameInHtml = (html: string) => html.replace(TEMPLATE_VARIABLE_TEXT_PATTERN, (written, found: string) => (found === key ? `{{${nextKey}}}` : written));
	const changeNode = (node: TemplateNode): TemplateNode => {
		const changed =
			node.type === 'variable' && node.attrs?.key === key
				? { ...node, attrs: { ...node.attrs, key: nextKey, ...(fallback !== undefined && { fallback }) } }
				: node.type === HTML_NODE_TYPE && nextKey !== key
					? { ...node, attrs: { ...node.attrs, html: renameInHtml(htmlOf(node)) } }
					: node;
		return changed.content ? { ...changed, content: changed.content.map(changeNode) } : changed;
	};

	return success({
		document: { ...document, content: document.content.map(changeNode) },
		variable: { fallback: fallback === undefined ? current.fallback : fallback, key: nextKey },
	});
}
