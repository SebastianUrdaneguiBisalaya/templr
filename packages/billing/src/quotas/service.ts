/**
 * The count quotas of the cloud plans, over the stored counts, so they run
 * without a database in tests.
 *
 * - A workspace has a single owner, and everything in it counts against
 *   that owner's plan, never against the plan of another member; the
 *   workspaces quota comes from the plan of the user creating the workspace.
 * - A user without a plan has a quota of 0 for everything; a `null` quota is
 *   unlimited.
 * - Checks of a workspace made for a signed-in user only apply to its
 *   members: for anyone else (or a malformed id) they pass, so the package
 *   called next answers `not_found` and nothing about the workspace leaks.
 * - Only new creation is checked: what already exists over a quota stays
 *   usable, nothing is deleted or locked.
 * - The audit log of a workspace only shows the events within the audit
 *   retention days of its owner's plan; older events are kept, not deleted.
 * - REST API renders are counted per workspace owner and calendar month
 *   (UTC), across every workspace they own: each render reserves one unit of
 *   the month's quota atomically before rendering and gives it back when the
 *   render fails, so concurrent renders never go over it.
 * - The service only exists when billing is enabled: without billing
 *   (self-hosted) there is no quota service and nothing is checked.
 *
 * @module
 */

import { attempt, BillingError, type BillingResult, failure, success } from '../errors';
import type { TierQuotas } from '../tiers/schemas';
import type { Entitlement } from '../tiers/service';

/** The stored counts the quotas compare against. */
export interface QuotaRepository {
	/** API keys of the workspace that are not revoked or expired. */
	readonly countApiKeys: (workspaceId: string, now: Date) => Promise<number>;
	/** Members with an editing role (owner, admin, editor) of the workspace, plus its pending invitations with one. */
	readonly countEditors: (workspaceId: string, now: Date) => Promise<number>;
	/** Workspaces the user is an owner of. */
	readonly countOwnedWorkspaces: (userId: string) => Promise<number>;
	/** REST API renders counted for the user in the month (its first day, `2026-12-01`). */
	readonly countRenders: (userId: string, month: string) => Promise<number>;
	/** Templates of the workspace. */
	readonly countTemplates: (workspaceId: string) => Promise<number>;
	/** The user of a membership of the workspace, or `undefined`. */
	readonly findMemberUser: (workspaceId: string, memberId: string) => Promise<string | undefined>;
	/** The single owner of the workspace, whose plan applies to it, or `undefined`. */
	readonly findWorkspaceOwner: (workspaceId: string) => Promise<string | undefined>;
	/** Whether the member of the workspace already has an editing role. */
	readonly isEditor: (workspaceId: string, memberId: string) => Promise<boolean>;
	/** Whether the user is a member of the workspace. */
	readonly isMember: (workspaceId: string, userId: string) => Promise<boolean>;
	/** The workspaces the user owns, by name. */
	readonly listOwnedWorkspaces: (userId: string) => Promise<readonly OwnedWorkspace[]>;
	/** The workspaces the user belongs to without owning them, by name, with their owner's name. */
	readonly listSharedWorkspaces: (userId: string) => Promise<readonly SharedWorkspace[]>;
	/**
	 * Gives back a render reserved with {@link QuotaRepository.reserveRender}
	 * whose render failed; the count never goes below 0.
	 */
	readonly releaseRender: (userId: string, month: string) => Promise<void>;
	/**
	 * Adds one render to the user's count for the month, atomically, only while
	 * the count is below `limit` (`null` is unlimited). Whether it was added.
	 */
	readonly reserveRender: (userId: string, month: string, limit: number | null) => Promise<boolean>;
	/** Bytes of the confirmed images of every workspace the user owns. */
	readonly storageBytes: (userId: string) => Promise<number>;
}

/** A workspace the user owns. */
export interface OwnedWorkspace {
	readonly id: string;
	readonly name: string;
}

/** A workspace the user belongs to without owning it: it counts against its owner's plan, never theirs. */
export interface SharedWorkspace {
	readonly id: string;
	readonly name: string;
	/** The name of its owner, whose plan applies; `null` when the owner's account no longer exists. */
	readonly ownerName: string | null;
}

/** How much of a quota is used; a `null` limit is unlimited. */
export interface QuotaUsage {
	readonly limit: number | null;
	readonly used: number;
}

/** The usage of the per-workspace quotas of a workspace the user owns. */
export interface WorkspaceUsage {
	readonly apiKeys: QuotaUsage;
	readonly editors: QuotaUsage;
	readonly id: string;
	readonly name: string;
	readonly templates: QuotaUsage;
}

/**
 * How much of each quota of their own plan a user has used. Everything
 * counted is in the workspaces they own; the workspaces of others are only
 * listed, since they count against their owner's plan.
 */
export interface UsageOverview {
	/** The per-workspace quotas of each workspace they own, by name. */
	readonly ownedWorkspaces: readonly WorkspaceUsage[];
	/** The REST API renders of this calendar month (UTC), across every workspace they own. */
	readonly renders: QuotaUsage;
	/** The workspaces they belong to without owning them, by name. */
	readonly sharedWorkspaces: readonly SharedWorkspace[];
	/** Bytes of image storage, across every workspace they own. */
	readonly storageBytes: QuotaUsage;
	/** The workspaces they own. */
	readonly workspaces: QuotaUsage;
}

/** What the quotas depend on. */
export interface QuotaServiceDeps {
	/** What a user is entitled to (`tierService(...).entitlement`). */
	readonly entitlement: (userId: string) => Promise<BillingResult<Entitlement>>;
	/** Returns the current time. */
	readonly now: () => Date;
	/** The stored counts. */
	readonly repository: QuotaRepository;
}

/**
 * Who a workspace check is made for: the signed-in user (`userId`), or
 * nobody when the caller was already authorized for the workspace (an API key).
 */
export interface QuotaCaller {
	readonly userId?: string;
}

/** How much of the audit log the plan shows. */
export interface AuditRetention {
	/** The retention days of the plan. */
	readonly days: number;
	/** The oldest event shown: now minus `days`. */
	readonly since: Date;
}

/** A render counted against the monthly quota, given back with `release` when the render fails. */
export interface RenderReservation {
	/** Gives the render back to the month's quota. */
	readonly release: () => Promise<BillingResult<null>>;
}

/** The checks run before creating something. Each answers `quota_exceeded` when the plan does not allow it. */
export interface QuotaService {
	/**
	 * The audit retention of the workspace's log: the days of its owner's plan
	 * and the oldest event shown (now minus those days); `null` shows every
	 * event (unlimited, or not checked, see {@link QuotaCaller}).
	 */
	readonly auditRetention: (workspaceId: string, caller: QuotaCaller) => Promise<BillingResult<AuditRetention | null>>;
	/** Before creating an API key in the workspace. */
	readonly checkApiKey: (workspaceId: string, caller: QuotaCaller) => Promise<BillingResult<null>>;
	/** Before adding an editor (inviting one, or giving a member an editing role). A member who is already an editor (`memberId`) is always allowed. */
	readonly checkEditor: (workspaceId: string, caller: QuotaCaller & { readonly memberId?: string }) => Promise<BillingResult<null>>;
	/** Before storing an image of `sizeBytes` in the workspace. */
	readonly checkStorage: (workspaceId: string, sizeBytes: number, caller: QuotaCaller) => Promise<BillingResult<null>>;
	/** Before creating a template in the workspace. */
	readonly checkTemplate: (workspaceId: string, caller: QuotaCaller) => Promise<BillingResult<null>>;
	/**
	 * Before transferring the workspace to the member `memberId`: their plan
	 * must allow one more workspace. What the workspace already has stays
	 * usable, like the other quotas.
	 */
	readonly checkTransfer: (workspaceId: string, caller: QuotaCaller & { readonly memberId: string }) => Promise<BillingResult<null>>;
	/** Before the user creates a workspace. */
	readonly checkWorkspace: (userId: string) => Promise<BillingResult<null>>;
	/** The highest rate limit, in requests per minute, the workspace's API keys may have; `null` is unlimited (or not checked, see {@link QuotaCaller}). */
	readonly rateLimitCap: (workspaceId: string, caller: QuotaCaller) => Promise<BillingResult<number | null>>;
	/**
	 * Before rendering a template of the workspace through the REST API:
	 * counts the render for the workspace owner's current month, or answers
	 * `quota_exceeded` when the month's renders are used up. Release the
	 * reservation when the render fails.
	 */
	readonly reserveRender: (workspaceId: string) => Promise<BillingResult<RenderReservation>>;
	/**
	 * How much of each quota of their own plan the user has used, with each
	 * workspace they own, and the workspaces of others they belong to.
	 */
	readonly usage: (userId: string) => Promise<BillingResult<UsageOverview>>;
}

/** Whether a value is a UUID; other ids never match a row. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** What each quota is called in the error messages. */
const QUOTA_LABELS: Readonly<Record<keyof TierQuotas, string>> = {
	apiKeysPerWorkspace: 'API keys per workspace',
	auditRetentionDays: 'days of audit log',
	editorsPerWorkspace: 'editors per workspace',
	rateLimitPerMinute: 'requests per minute per API key',
	rendersPerMonth: 'renders per month',
	storageBytes: 'bytes of image storage',
	templatesPerWorkspace: 'templates per workspace',
	workspaces: 'workspaces',
};

/**
 * The value of a quota for an entitlement: `null` (unlimited) when not
 * limited, 0 without a plan, otherwise the tier's value.
 *
 * @param entitlement - What the user is entitled to.
 * @param quota - The quota to read.
 */
export function quotaOf(entitlement: Entitlement, quota: keyof TierQuotas): number | null {
	if (!entitlement.limited) return null;
	return entitlement.tier ? entitlement.tier.quotas[quota] : 0;
}

/**
 * Whether adding `adding` to `used` stays within `limit`; a `null` limit is unlimited.
 *
 * @param used - What is already used.
 * @param adding - What is about to be added.
 * @param limit - The quota.
 */
export function withinQuota(used: number, adding: number, limit: number | null): boolean {
	return limit === null || used + adding <= limit;
}

/**
 * The calendar month (UTC) of a date, as its first day: `2026-12-01`.
 *
 * @param date - The date.
 */
export function monthOf(date: Date): string {
	return `${date.getUTCFullYear().toString().padStart(4, '0')}-${(date.getUTCMonth() + 1).toString().padStart(2, '0')}-01`;
}

/** A reservation with nothing to give back: the render was not counted. */
const NOT_COUNTED: RenderReservation = { release: () => Promise.resolve(success(null)) };

/**
 * Creates the quota checks.
 *
 * @param deps - The entitlements, the repository and the clock.
 */
export function quotaService(deps: QuotaServiceDeps): QuotaService {
	const { entitlement, now, repository } = deps;

	/** The quota of the user's plan. */
	async function userQuota(userId: string, quota: keyof TierQuotas): Promise<BillingResult<number | null>> {
		const entitled = await entitlement(userId);
		return entitled.ok ? success(quotaOf(entitled.data, quota)) : entitled;
	}

	/** The quota of the plan of the workspace's owner; 0 when the workspace has no owner. */
	async function workspaceQuota(workspaceId: string, quota: keyof TierQuotas): Promise<BillingResult<number | null>> {
		const owner = await attempt('Could not read the workspace owner.', () => repository.findWorkspaceOwner(workspaceId));
		if (!owner.ok) return owner;
		return owner.data ? await userQuota(owner.data, quota) : success(0);
	}

	/**
	 * Runs a check of the workspace only when it applies: a well-formed id, and
	 * a member when made for a user. Otherwise it passes (`null`, unlimited).
	 */
	async function scoped<T>(workspaceId: string, caller: QuotaCaller, run: () => Promise<BillingResult<T | null>>): Promise<BillingResult<T | null>> {
		if (!UUID.test(workspaceId)) return success(null);
		const { userId } = caller;
		if (userId !== undefined) {
			const member = await attempt('Could not read the membership.', () => repository.isMember(workspaceId, userId));
			if (!member.ok) return member;
			if (!member.data) return success(null);
		}
		return await run();
	}

	/** The per-workspace quotas of a workspace the user owns, against the limits of their plan. */
	async function usageOf(workspace: OwnedWorkspace, limit: (quota: keyof TierQuotas) => number | null): Promise<BillingResult<WorkspaceUsage>> {
		const counted = await attempt('Could not read the usage.', () =>
			Promise.all([repository.countApiKeys(workspace.id, now()), repository.countEditors(workspace.id, now()), repository.countTemplates(workspace.id)])
		);
		if (!counted.ok) return counted;
		const [apiKeys, editors, templates] = counted.data;
		return success({
			apiKeys: { limit: limit('apiKeysPerWorkspace'), used: apiKeys },
			editors: { limit: limit('editorsPerWorkspace'), used: editors },
			id: workspace.id,
			name: workspace.name,
			templates: { limit: limit('templatesPerWorkspace'), used: templates },
		});
	}

	/** Compares a count with a quota, reading the count only when the quota is limited. */
	async function check(quota: keyof TierQuotas, limit: BillingResult<number | null>, count: () => Promise<number>, adding = 1): Promise<BillingResult<null>> {
		if (!limit.ok) return limit;
		if (limit.data === null) return success(null);
		const used = await attempt('Could not read the usage.', count);
		if (!used.ok) return used;
		if (withinQuota(used.data, adding, limit.data)) return success(null);
		return failure(new BillingError('quota_exceeded', `The plan allows ${limit.data} ${QUOTA_LABELS[quota]}.`));
	}

	return {
		auditRetention: (workspaceId, caller) =>
			scoped(workspaceId, caller, async () => {
				const days = await workspaceQuota(workspaceId, 'auditRetentionDays');
				if (!days.ok) return days;
				return success(days.data === null ? null : { days: days.data, since: new Date(now().getTime() - days.data * DAY_MS) });
			}),

		checkApiKey: (workspaceId, caller) =>
			scoped(workspaceId, caller, async () => await check('apiKeysPerWorkspace', await workspaceQuota(workspaceId, 'apiKeysPerWorkspace'), () => repository.countApiKeys(workspaceId, now()))),

		checkEditor: (workspaceId, caller) =>
			scoped(workspaceId, caller, async () => {
				const { memberId } = caller;
				if (memberId !== undefined) {
					// A malformed id never matches a member; the package answers `not_found`.
					if (!UUID.test(memberId)) return success(null);
					const editor = await attempt('Could not read the member.', () => repository.isEditor(workspaceId, memberId));
					if (!editor.ok) return editor;
					if (editor.data) return success(null);
				}
				return await check('editorsPerWorkspace', await workspaceQuota(workspaceId, 'editorsPerWorkspace'), () => repository.countEditors(workspaceId, now()));
			}),

		checkStorage: (workspaceId, sizeBytes, caller) =>
			scoped(workspaceId, caller, async () => {
				const owner = await attempt('Could not read the workspace owner.', () => repository.findWorkspaceOwner(workspaceId));
				if (!owner.ok) return owner;
				const ownerId = owner.data;
				const limit = ownerId ? await userQuota(ownerId, 'storageBytes') : success(0);
				return await check('storageBytes', limit, () => (ownerId ? repository.storageBytes(ownerId) : Promise.resolve(0)), sizeBytes);
			}),

		checkTemplate: (workspaceId, caller) =>
			scoped(workspaceId, caller, async () => await check('templatesPerWorkspace', await workspaceQuota(workspaceId, 'templatesPerWorkspace'), () => repository.countTemplates(workspaceId))),

		checkTransfer: (workspaceId, caller) =>
			scoped(workspaceId, caller, async () => {
				const { memberId } = caller;
				// A malformed id never matches a member; the package answers `not_found`.
				if (!UUID.test(memberId)) return success(null);
				const target = await attempt('Could not read the member.', () => repository.findMemberUser(workspaceId, memberId));
				if (!target.ok) return target;
				const userId = target.data;
				if (userId === undefined) return success(null);
				return await check('workspaces', await userQuota(userId, 'workspaces'), () => repository.countOwnedWorkspaces(userId));
			}),

		checkWorkspace: async userId => await check('workspaces', await userQuota(userId, 'workspaces'), () => repository.countOwnedWorkspaces(userId)),

		rateLimitCap: (workspaceId, caller) => scoped(workspaceId, caller, () => workspaceQuota(workspaceId, 'rateLimitPerMinute')),

		reserveRender: async workspaceId => {
			// A malformed id never matches a template; the package answers `not_found`.
			if (!UUID.test(workspaceId)) return success(NOT_COUNTED);
			const owner = await attempt('Could not read the workspace owner.', () => repository.findWorkspaceOwner(workspaceId));
			if (!owner.ok) return owner;
			const ownerId = owner.data;
			const limit = ownerId ? await userQuota(ownerId, 'rendersPerMonth') : success(0);
			if (!limit.ok) return limit;
			const quota = limit.data;
			const exceeded = failure(new BillingError('quota_exceeded', `The plan allows ${quota} ${QUOTA_LABELS.rendersPerMonth}.`));
			if (!ownerId || (quota !== null && quota <= 0)) return exceeded;
			const month = monthOf(now());
			const reserved = await attempt('Could not count the render.', () => repository.reserveRender(ownerId, month, quota));
			if (!reserved.ok) return reserved;
			if (!reserved.data) return exceeded;
			const release = async () => {
				await repository.releaseRender(ownerId, month);
				return null;
			};
			return success({ release: () => attempt('Could not give the render back.', release) });
		},

		usage: async userId => {
			const entitled = await entitlement(userId);
			if (!entitled.ok) return entitled;
			const limit = (quota: keyof TierQuotas) => quotaOf(entitled.data, quota);
			const counted = await attempt('Could not read the usage.', async () => {
				const [owned, shared, renders, storageBytes] = await Promise.all([
					repository.listOwnedWorkspaces(userId),
					repository.listSharedWorkspaces(userId),
					repository.countRenders(userId, monthOf(now())),
					repository.storageBytes(userId),
				]);
				return { owned, renders, shared, storageBytes };
			});
			if (!counted.ok) return counted;
			const ownedWorkspaces: WorkspaceUsage[] = [];
			for (const workspace of counted.data.owned) {
				const usage = await usageOf(workspace, limit);
				if (!usage.ok) return usage;
				ownedWorkspaces.push(usage.data);
			}
			return success({
				ownedWorkspaces,
				renders: { limit: limit('rendersPerMonth'), used: counted.data.renders },
				sharedWorkspaces: counted.data.shared,
				storageBytes: { limit: limit('storageBytes'), used: counted.data.storageBytes },
				workspaces: { limit: limit('workspaces'), used: counted.data.owned.length },
			});
		},
	};
}
