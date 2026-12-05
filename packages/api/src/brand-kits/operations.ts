/**
 * Brand kit operations of the web app, shared by Server Actions (writes) and
 * Server Components (reads). The user always comes from the session; the
 * role and the workspace are checked by `@templr/brand-kits`. Successful
 * writes refresh the current page, so the Server Components that read brand
 * kits render the change.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as brandKitsPackage from '@templr/brand-kits';
import type { CreateBrandKitInput, UpdateBrandKitInput } from '@templr/brand-kits';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/brand-kits` functions the operations use. */
export type BrandKitsApi = Pick<typeof brandKitsPackage, 'createBrandKit' | 'deleteBrandKit' | 'getBrandKit' | 'listBrandKits' | 'setDefaultBrandKit' | 'updateBrandKit'>;

/** What the operations depend on. */
export interface BrandKitOperationsDeps extends SessionDeps {
	/** The brand kits package. */
	readonly brandKits: BrandKitsApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here. Ids
 * are checked by the package (malformed or inaccessible ids return
 * `not_found`), and so are the names and settings of brand kits.
 */
const workspaceArgs = z.object({ workspaceId: z.string() });
const brandKitArgs = workspaceArgs.extend({ brandKitId: z.string() });

/**
 * Creates the brand kit operations.
 *
 * @param deps - The session reader, the page refresh and the brand kits package.
 */
export function brandKitOperations(deps: BrandKitOperationsDeps) {
	const { brandKits } = deps;
	const { read: run, write } = sessionRunners(deps);

	return {
		/** Creates a brand kit; the first one of a workspace becomes its default. Requires `template:create`. */
		create: (workspaceId: string, input: CreateBrandKitInput) => write(workspaceArgs, { workspaceId }, (userId, args) => brandKits.createBrandKit(userId, args.workspaceId, input)),

		/** Deletes a brand kit. Requires `template:delete`. */
		delete: (workspaceId: string, brandKitId: string) => write(brandKitArgs, { brandKitId, workspaceId }, (userId, args) => brandKits.deleteBrandKit(userId, args.workspaceId, args.brandKitId)),

		/** Reads a brand kit with its settings. Requires `template:read`. */
		get: (workspaceId: string, brandKitId: string) => run(brandKitArgs, { brandKitId, workspaceId }, (userId, args) => brandKits.getBrandKit(userId, args.workspaceId, args.brandKitId)),

		/** Lists every brand kit of the workspace, the default first. Requires `template:read`. */
		list: (workspaceId: string) => run(workspaceArgs, { workspaceId }, (userId, args) => brandKits.listBrandKits(userId, args.workspaceId)),

		/** Makes a brand kit the workspace's default. Requires `template:update`. */
		setDefault: (workspaceId: string, brandKitId: string) =>
			write(brandKitArgs, { brandKitId, workspaceId }, (userId, args) => brandKits.setDefaultBrandKit(userId, args.workspaceId, args.brandKitId)),

		/** Renames a brand kit, replaces its settings, or both. Requires `template:update`. */
		update: (workspaceId: string, brandKitId: string, input: UpdateBrandKitInput) =>
			write(brandKitArgs, { brandKitId, workspaceId }, (userId, args) => brandKits.updateBrandKit(userId, args.workspaceId, args.brandKitId, input)),
	};
}

/** The brand kit operations. */
export type BrandKitOperations = ReturnType<typeof brandKitOperations>;
