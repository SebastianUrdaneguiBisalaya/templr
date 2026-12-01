/**
 * The workspaces the sidebar switches between.
 *
 * @module
 */

/** A workspace of the signed-in user, as the workspace switcher shows it. */
export interface WorkspaceOption {
	readonly id: string;
	readonly name: string;
}
