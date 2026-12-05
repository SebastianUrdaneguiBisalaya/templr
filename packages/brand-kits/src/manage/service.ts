/**
 * Create, read, list, update, make default and delete brand kits over their
 * dependencies (the workspace access check, the stored rows and the audit
 * log), so the rules run without a database in tests. Every operation checks
 * the caller's access first, then passes the authorized workspace to every
 * query; brand kits of other workspaces are reported as `not_found`. Every
 * change is recorded in the audit log.
 *
 * @module
 */

import { type AuditEventInput, userActor } from '@templr/audit/events';
import type { WorkspacePermission } from '@templr/auth/permissions';
import { attempt, BrandKitsError, type BrandKitsResult, failure, success } from '../errors';
import { BRAND_KIT_PERMISSIONS, type BrandKitOperation } from './permissions';
import {
	type BrandKit,
	type BrandKitRow,
	type BrandKitSettings,
	type BrandKitSummary,
	type CreateBrandKitInput,
	parseBrandKitId,
	parseCreateBrandKitInput,
	parseUpdateBrandKitInput,
	toBrandKit,
	type UpdateBrandKitInput,
} from './schemas';

/** The stored brand kits; every method filters by the given workspace. */
export interface BrandKitRepository {
	/** The brand kit with this id in the workspace, or `undefined`. */
	readonly find: (workspaceId: string, id: string) => Promise<BrandKitRow | undefined>;
	/** Inserts a brand kit and returns its row; it is the default when the workspace has no other brand kit. */
	readonly insert: (values: { readonly name: string; readonly settings: BrandKitSettings; readonly workspaceId: string }) => Promise<BrandKitRow>;
	/** Every brand kit of the workspace without settings: the default first, then by name. */
	readonly list: (workspaceId: string) => Promise<readonly BrandKitSummary[]>;
	/** Every brand kit of the workspace with its settings, in the order of {@link BrandKitRepository.list}. */
	readonly listWithSettings: (workspaceId: string) => Promise<readonly BrandKitRow[]>;
	/** Makes the brand kit with this id the workspace's only default and returns its row, or `undefined`. */
	readonly makeDefault: (workspaceId: string, id: string) => Promise<BrandKitRow | undefined>;
	/**
	 * Deletes the brand kit with this id in the workspace and returns its id
	 * and name, or `undefined`. When it was the default, the most recently
	 * updated remaining brand kit becomes the default.
	 */
	readonly remove: (workspaceId: string, id: string) => Promise<{ readonly id: string; readonly name: string } | undefined>;
	/** Changes the brand kit with this id in the workspace and returns its row, or `undefined`. */
	readonly update: (workspaceId: string, id: string, changes: { readonly name?: string; readonly settings?: BrandKitSettings }) => Promise<BrandKitRow | undefined>;
}

/** What the service depends on. */
export interface BrandKitServiceDeps {
	/**
	 * Checks that a user has a permission in a workspace (`requireWorkspaceAccess`)
	 * and returns the authorized workspace id; `not_found` for non-members,
	 * `forbidden` when the role lacks the permission.
	 */
	readonly authorize: (userId: string, workspaceId: string, permission: WorkspacePermission) => Promise<BrandKitsResult<string>>;
	/** Records audit events (`recordAuditEvent`); never fails. */
	readonly record: (event: AuditEventInput) => Promise<void>;
	/** The stored brand kits. */
	readonly repository: BrandKitRepository;
}

/** The id of a deleted brand kit. */
export interface DeletedBrandKit {
	readonly id: string;
}

const notFound = () => failure(new BrandKitsError('not_found', 'Brand kit not found.'));

/**
 * Creates the brand kits service.
 *
 * @param deps - The access check, the stored brand kits and the audit log.
 */
export function brandKitService(deps: BrandKitServiceDeps) {
	const { repository } = deps;
	const authorize = (userId: string, workspaceId: string, operation: BrandKitOperation) => deps.authorize(userId, workspaceId, BRAND_KIT_PERMISSIONS[operation]);

	/** Validates a row, or reports a missing one as `not_found`. */
	const fromRow = (row: BrandKitRow | undefined): BrandKitsResult<BrandKit> => (row === undefined ? notFound() : toBrandKit(row));

	return {
		/**
		 * Creates a brand kit; the first one of a workspace becomes its default.
		 * Requires `template:create` (`viewer` gets `forbidden`). Recorded as
		 * `brand_kit.created`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param input - The name and, optionally, the settings of the brand kit.
		 * @returns The new brand kit, an access error or `invalid_input`.
		 */
		async create(userId: string, workspaceId: string, input: CreateBrandKitInput): Promise<BrandKitsResult<BrandKit>> {
			const workspace = await authorize(userId, workspaceId, 'create');
			if (!workspace.ok) return workspace;

			const parsed = parseCreateBrandKitInput(input);
			if (!parsed.ok) return parsed;

			const row = await attempt('Could not create the brand kit.', () => repository.insert({ ...parsed.data, workspaceId: workspace.data }));
			if (!row.ok) return row;
			await deps.record({ action: 'brand_kit.created', actor: userActor(userId), metadata: { name: row.data.name }, resourceId: row.data.id, workspaceId: workspace.data });
			return toBrandKit(row.data);
		},

		/**
		 * Reads a brand kit with its settings. Requires `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param brandKitId - The brand kit from the request.
		 * @returns The brand kit, an access error, `not_found` when it does not exist or belongs to another workspace, or `invalid_settings`.
		 */
		async get(userId: string, workspaceId: string, brandKitId: string): Promise<BrandKitsResult<BrandKit>> {
			const workspace = await authorize(userId, workspaceId, 'get');
			if (!workspace.ok) return workspace;

			const id = parseBrandKitId(brandKitId);
			if (!id.ok) return id;

			const row = await attempt('Could not read the brand kit.', () => repository.find(workspace.data, id.data));
			return row.ok ? fromRow(row.data) : row;
		},

		/**
		 * Lists every brand kit of a workspace without its settings: the default
		 * first, then by name. Requires `template:read`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 */
		async list(userId: string, workspaceId: string): Promise<BrandKitsResult<readonly BrandKitSummary[]>> {
			const workspace = await authorize(userId, workspaceId, 'list');
			if (!workspace.ok) return workspace;
			return await attempt('Could not list the brand kits.', () => repository.list(workspace.data));
		},

		/**
		 * Reads every brand kit of a workspace with its settings, the default
		 * first, without checking access. Callers must have authorized the
		 * workspace already, e.g. with `requireApiKey` or `requireMcpAccess`,
		 * whose `workspaceId` is safe to pass here.
		 *
		 * @param workspaceId - An authorized workspace id.
		 * @returns The brand kits, or `invalid_settings` when stored settings are invalid.
		 */
		async read(workspaceId: string): Promise<BrandKitsResult<readonly BrandKit[]>> {
			const rows = await attempt('Could not list the brand kits.', () => repository.listWithSettings(workspaceId));
			if (!rows.ok) return rows;
			const kits: BrandKit[] = [];
			for (const row of rows.data) {
				const kit = toBrandKit(row);
				if (!kit.ok) return kit;
				kits.push(kit.data);
			}
			return success(kits);
		},

		/**
		 * Makes a brand kit the workspace's default; the previous default stops
		 * being it. Requires `template:update` (`viewer` gets `forbidden`).
		 * Recorded as `brand_kit.default_changed`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param brandKitId - The brand kit from the request.
		 * @returns The new default brand kit, an access error or `not_found`.
		 */
		async setDefault(userId: string, workspaceId: string, brandKitId: string): Promise<BrandKitsResult<BrandKit>> {
			const workspace = await authorize(userId, workspaceId, 'setDefault');
			if (!workspace.ok) return workspace;

			const id = parseBrandKitId(brandKitId);
			if (!id.ok) return id;

			const row = await attempt('Could not change the default brand kit.', () => repository.makeDefault(workspace.data, id.data));
			if (!row.ok) return row;
			if (row.data === undefined) return notFound();
			await deps.record({ action: 'brand_kit.default_changed', actor: userActor(userId), metadata: { name: row.data.name }, resourceId: row.data.id, workspaceId: workspace.data });
			return toBrandKit(row.data);
		},

		/**
		 * Renames a brand kit, replaces its settings, or both. Requires
		 * `template:update` (`viewer` gets `forbidden`). Recorded as `brand_kit.updated`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param brandKitId - The brand kit from the request.
		 * @param input - The fields to change; at least one.
		 * @returns The updated brand kit, an access error, `not_found` or `invalid_input`.
		 */
		async update(userId: string, workspaceId: string, brandKitId: string, input: UpdateBrandKitInput): Promise<BrandKitsResult<BrandKit>> {
			const workspace = await authorize(userId, workspaceId, 'update');
			if (!workspace.ok) return workspace;

			const id = parseBrandKitId(brandKitId);
			if (!id.ok) return id;

			const parsed = parseUpdateBrandKitInput(input);
			if (!parsed.ok) return parsed;

			// The name before a rename, for the audit log.
			const previous = parsed.data.name === undefined ? success(undefined) : await attempt('Could not read the brand kit.', () => repository.find(workspace.data, id.data));
			if (!previous.ok) return previous;
			if (parsed.data.name !== undefined && previous.data === undefined) return notFound();
			const previousName = previous.data?.name;

			const row = await attempt('Could not update the brand kit.', () => repository.update(workspace.data, id.data, parsed.data));
			if (!row.ok) return row;
			if (row.data === undefined) return notFound();
			const renamed = previousName !== undefined && previousName !== row.data.name;
			await deps.record({
				action: 'brand_kit.updated',
				actor: userActor(userId),
				metadata: { name: row.data.name, settingsChanged: parsed.data.settings !== undefined, ...(renamed ? { previousName } : {}) },
				resourceId: row.data.id,
				workspaceId: workspace.data,
			});
			return toBrandKit(row.data);
		},

		/**
		 * Deletes a brand kit (a soft delete). When it was the default, the most
		 * recently updated remaining brand kit becomes the default. Requires
		 * `template:delete` (`viewer` gets `forbidden`). Recorded as `brand_kit.deleted`.
		 *
		 * @param userId - The session user's id; never from the client.
		 * @param workspaceId - The workspace from the request.
		 * @param brandKitId - The brand kit from the request.
		 * @returns The deleted id, an access error or `not_found`.
		 */
		async delete(userId: string, workspaceId: string, brandKitId: string): Promise<BrandKitsResult<DeletedBrandKit>> {
			const workspace = await authorize(userId, workspaceId, 'delete');
			if (!workspace.ok) return workspace;

			const id = parseBrandKitId(brandKitId);
			if (!id.ok) return id;

			const deleted = await attempt('Could not delete the brand kit.', () => repository.remove(workspace.data, id.data));
			if (!deleted.ok) return deleted;
			if (deleted.data === undefined) return notFound();
			await deps.record({ action: 'brand_kit.deleted', actor: userActor(userId), metadata: { name: deleted.data.name }, resourceId: deleted.data.id, workspaceId: workspace.data });
			return success({ id: deleted.data.id });
		},
	};
}

/** The brand kits service. */
export type BrandKitService = ReturnType<typeof brandKitService>;
