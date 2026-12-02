import { Extension } from '@tiptap/core';
import { Fragment, type Node, type Slice } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

const COLUMN = 'columnsColumn';

/** The column a drag carries, when it carries exactly one. */
function draggedColumn(slice: Slice): Node | null {
	const node = slice.content.childCount === 1 ? slice.content.firstChild : null;
	return node?.type.name === COLUMN ? node : null;
}

/** The slot (0 to the row's column count) where a column dropped at the pointer goes, in the row at `rowPos`; `null` outside that row. */
function dropSlot(view: EditorView, event: DragEvent, rowPos: number): number | null {
	const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
	if (!at) return null;
	const $drop = view.state.doc.resolve(at.pos);
	for (let depth = $drop.depth; depth > 0; depth--) {
		if ($drop.node(depth).type.name !== COLUMN || $drop.before(depth - 1) !== rowPos) continue;
		const index = $drop.index(depth - 1);
		const dom = view.nodeDOM($drop.before(depth));
		if (!(dom instanceof HTMLElement)) return index;
		const rect = dom.getBoundingClientRect();
		return event.clientX > rect.left + rect.width / 2 ? index + 1 : index;
	}
	return null;
}

/**
 * Reorders columns by dragging them. ProseMirror drops a dragged column at
 * the text position under the pointer, which splits that column into a new
 * row; instead, a column dropped on its own row moves before or after the
 * column under the pointer, and dropped anywhere else it stays where it was.
 */
export const ColumnReorder = Extension.create({
	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('columnReorder'),
				props: {
					handleDrop: (view, event, slice, moved) => {
						if (!moved || !draggedColumn(slice)) return false;
						event.preventDefault();
						// The drag handle selects the dragged column when the drag starts.
						const { from } = view.state.selection;
						if (view.state.doc.nodeAt(from)?.type.name !== COLUMN) return true;
						const $source = view.state.doc.resolve(from);
						const row = $source.parent;
						const rowPos = $source.before();
						const source = $source.index();
						const slot = dropSlot(view, event, rowPos);
						if (slot === null || slot === source || slot === source + 1) return true;
						const columns: Node[] = [];
						row.forEach(column => {
							columns.push(column);
						});
						const [column] = columns.splice(source, 1);
						if (!column) return true;
						columns.splice(slot > source ? slot - 1 : slot, 0, column);
						const start = $source.start();
						view.dispatch(view.state.tr.replaceWith(start, start + row.content.size, Fragment.fromArray(columns)).scrollIntoView());
						return true;
					},
				},
			}),
		];
	},
	name: 'columnReorder',
});
