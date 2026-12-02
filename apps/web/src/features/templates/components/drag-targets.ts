import type { Editor } from '@tiptap/core';
import type { DragHandleRule, RuleContext } from '@tiptap/extension-drag-handle';

/** Where the pointer is over the canvas, in viewport pixels. */
export interface Pointer {
	readonly x: number;
	readonly y: number;
}

/** What the drag handle points at: a column, a block inside a column, or any other block. */
export type DragTargetKind = 'block' | 'column' | 'inColumn';

/** How close to a column's top edge, in pixels, the pointer targets the column instead of its content. */
const COLUMN_TOP_BAND_PX = 16;

/** How close to a row of columns' left edge, in pixels, the pointer targets the whole row. */
const ROW_LEFT_BAND_PX = 8;

const COLUMN = 'columnsColumn';
const COLUMN_ROWS = new Set(['twoColumns', 'threeColumns', 'fourColumns']);

/** Excludes a candidate, like the library's own rules (its score starts at 1000). */
const EXCLUDE = 1000;

/** The bounding box of the nearest ancestor of the candidate whose type matches, if any. */
function ancestorRect({ $pos, depth, view }: RuleContext, matches: (type: string) => boolean): DOMRect | null {
	for (let current = depth - 1; current > 0; current--) {
		if (!matches($pos.node(current).type.name)) continue;
		const dom = view.nodeDOM($pos.before(current));
		return dom instanceof HTMLElement ? dom.getBoundingClientRect() : null;
	}
	return null;
}

/**
 * Drag targets for rows of columns, which the library's edge detection does
 * not handle: near a column's left edge it picks the whole row, and a column
 * never wins over its content. With them:
 *
 * - the top band of a column targets the column (to reorder columns);
 * - the left band of a row targets the whole row;
 * - anywhere else, the innermost block, as usual.
 *
 * @param pointer - Reads where the pointer is now.
 */
export function columnDragRules(pointer: () => Pointer | null): DragHandleRule[] {
	return [
		{
			evaluate: context => {
				const point = pointer();
				const column = point && ancestorRect(context, type => type === COLUMN);
				return column && point.y - column.top < COLUMN_TOP_BAND_PX ? EXCLUDE : 0;
			},
			id: 'columnTopBand',
		},
		{
			evaluate: context => {
				const point = pointer();
				const row = point && ancestorRect(context, type => COLUMN_ROWS.has(type));
				return row && point.x - row.left < ROW_LEFT_BAND_PX ? EXCLUDE : 0;
			},
			id: 'columnsRowLeftBand',
		},
	];
}

/**
 * What the block at `pos` is for the drag handle.
 *
 * @param editor - The editor.
 * @param type - The block's node type.
 * @param pos - The position right before the block.
 */
export function dragTargetKind(editor: Editor, type: string, pos: number): DragTargetKind {
	if (type === COLUMN) return 'column';
	if (pos < 0 || pos > editor.state.doc.content.size) return 'block';
	const resolved = editor.state.doc.resolve(pos);
	for (let depth = resolved.depth; depth > 0; depth--) {
		if (resolved.node(depth).type.name === COLUMN) return 'inColumn';
	}
	return 'block';
}
