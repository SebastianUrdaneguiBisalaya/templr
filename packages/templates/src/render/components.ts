/**
 * Resolving reusable components in a template document. A template holds
 * `component` nodes that reference a component by id; before rendering or
 * listing variables they are replaced with the component's content, and a
 * published version stores the document already resolved, so it never
 * changes when a component is edited. Pure, so it can be tested without a
 * database.
 *
 * @module
 */

import { COMPONENT_NODE_TYPE, type TemplateDocument, type TemplateNode } from './document';

/** The node type `@react-email/editor` wraps the whole email in. */
const CONTAINER_NODE_TYPE = 'container';

/** The component id of a `component` node, or `null` when it has none. */
function componentIdOf(node: TemplateNode): string | null {
	const id = node.attrs?.componentId;
	return typeof id === 'string' && id !== '' ? id : null;
}

/**
 * The ids of the components a document references, once each, in document
 * order.
 *
 * @param document - A template document.
 */
export function listComponentIds(document: TemplateDocument): readonly string[] {
	const ids = new Set<string>();
	const visit = (nodes: readonly TemplateNode[]) => {
		for (const node of nodes) {
			const id = node.type === COMPONENT_NODE_TYPE ? componentIdOf(node) : null;
			if (id !== null) ids.add(id);
			visit(node.content ?? []);
		}
	};
	visit(document.content);
	return [...ids];
}

/**
 * The blocks a component contributes to a template: its document's content,
 * without the email container the editor wraps it in (the template has its
 * own).
 */
function blocksOf(component: TemplateDocument): readonly TemplateNode[] {
	const [only] = component.content;
	return component.content.length === 1 && only?.type === CONTAINER_NODE_TYPE ? (only.content ?? []) : component.content;
}

/**
 * Replaces every `component` node with the content of its component. A
 * component that is not in `components` (deleted, or of another workspace)
 * is removed, so it renders nothing. A document left empty gets an empty
 * paragraph, since a document needs at least one node.
 *
 * @param document - A template document.
 * @param components - The documents of the referenced components, by id.
 * @returns The document without `component` nodes.
 *
 * @example
 * ```ts
 * const resolved = inlineComponents(draft, new Map([[footerId, footer.document]]));
 * ```
 */
export function inlineComponents(document: TemplateDocument, components: ReadonlyMap<string, TemplateDocument>): TemplateDocument {
	const inline = (nodes: readonly TemplateNode[]): TemplateNode[] =>
		nodes.flatMap(node => {
			if (node.type === COMPONENT_NODE_TYPE) {
				const id = componentIdOf(node);
				const component = id === null ? undefined : components.get(id);
				return component === undefined ? [] : [...blocksOf(component)];
			}
			return node.content === undefined ? [node] : [{ ...node, content: inline(node.content) }];
		});
	const content = inline(document.content);
	return { ...document, content: content.length === 0 ? [{ type: 'paragraph' }] : content };
}
