import { createVariableNode } from '@templr/templates/extensions';
import { TEMPLATE_VARIABLE_TEXT_PATTERN } from '@templr/templates/schemas';
import { InputRule, PasteRule, type Range } from '@tiptap/core';
import type { NodeType } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';

/** `{{ key }}` right before the cursor, as typed. */
const TYPED = new RegExp(`${TEMPLATE_VARIABLE_TEXT_PATTERN.source}$`);

/** Every `{{ key }}` of a pasted text. */
const PASTED = new RegExp(TEMPLATE_VARIABLE_TEXT_PATTERN.source, 'g');

/**
 * Replaces the `{{ key }}` text in `range` with a variable, keeping the formatting
 * (bold, link...) of that text so the variable renders with it.
 */
function toVariable(state: EditorState, range: Range, type: NodeType, key: string | undefined) {
	if (key === undefined) return null;
	const marks = state.doc.nodeAt(range.from)?.marks ?? [];
	state.tr.replaceWith(range.from, range.to, type.create({ fallback: null, key }, null, marks));
}

/**
 * The template variable node of the editor: typing or pasting `{{ name }}`, with
 * any spaces around a valid key, turns it into a variable with the trimmed key.
 * Text with an invalid key stays text, and a copied variable pastes back as
 * the same variable. Only the editor needs these rules; the
 * server renders with {@link createVariableNode} alone.
 */
export const VariableChip = createVariableNode({}).extend({
	// Read back from the HTML the node renders, so a copied variable keeps its key and fallback when pasted.
	addAttributes() {
		return {
			fallback: { default: null, parseHTML: element => element.getAttribute('data-fallback') },
			key: { default: '', parseHTML: element => element.getAttribute('data-variable') ?? '' },
		};
	},
	addInputRules() {
		return [new InputRule({ find: TYPED, handler: ({ match, range, state }) => toVariable(state, range, this.type, match[1]) })];
	},
	addPasteRules() {
		return [new PasteRule({ find: PASTED, handler: ({ match, range, state }) => toVariable(state, range, this.type, match[1]) })];
	},
});
