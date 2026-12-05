/**
 * Turns a stored audit event into what the audit page shows: a one-line
 * summary for the table and labeled rows for the detail sheet.
 *
 * @module
 */

import type { AuditEvent, AuditMetadata } from '@templr/audit';
import { API_KEY_SCOPES } from '@templr/auth/api-keys/schemas';
import type { WorkspaceRole } from '@templr/auth/permissions';
import type { Translator } from '@templr/i18n';
import { formatBytes } from '@/features/billing/format';
import { brandKitPath } from '@/features/brand-kits/paths';
import { componentPath } from '@/features/components/paths';
import { templatePath } from '@/features/templates/paths';

/** One labeled value of the detail sheet. */
export interface AuditDetailRow {
	readonly label: string;
	readonly value: string;
}

/** What the page shows about an event besides its date, actor and action. */
export interface AuditEventDescription {
	/** What changed, e.g. `Content edited`; `null` when there is nothing to add. */
	readonly change: string | null;
	/** The page of the template or component, when it still exists. */
	readonly href: string | null;
	/** The kind of resource, e.g. `Template`. */
	readonly resource: string;
	/** The labeled details of the sheet. */
	readonly rows: readonly AuditDetailRow[];
	/** What it happened to, e.g. the template's name; `null` when unknown. */
	readonly subject: string | null;
}

/** Names the page already knows, to show people and keys instead of ids. */
export interface AuditNames {
	/** API key names by id. */
	readonly keys: ReadonlyMap<string, string>;
	readonly locale: string;
	/** Member names by user id. */
	readonly members: ReadonlyMap<string, string>;
}

const text = (metadata: AuditMetadata, key: string): string | null => {
	const value = metadata[key];
	return typeof value === 'string' && value.length > 0 ? value : null;
};

const numeric = (metadata: AuditMetadata, key: string): number | null => {
	const value = metadata[key];
	return typeof value === 'number' ? value : null;
};

const flag = (metadata: AuditMetadata, key: string): boolean => metadata[key] === true;

/** Every workspace role, to read a stored role. */
const ROLES = ['owner', 'admin', 'editor', 'viewer'] as const satisfies readonly WorkspaceRole[];

/** The kind of resource of each stored resource type. */
function resourceLabel(t: Translator, resourceType: string): string {
	switch (resourceType) {
		case 'api_key':
			return t('audit.resource.api_key');
		case 'asset':
			return t('audit.resource.asset');
		case 'asset_folder':
			return t('audit.resource.asset_folder');
		case 'brand_kit':
			return t('audit.resource.brand_kit');
		case 'component':
			return t('audit.resource.component');
		case 'invitation':
			return t('audit.resource.invitation');
		case 'member':
			return t('audit.resource.member');
		case 'template':
			return t('audit.resource.template');
		case 'workspace':
			return t('audit.resource.workspace');
		default:
			return resourceType;
	}
}

/** `100 requests / 60 s`, or `No limit`. */
function rateLimitText(t: Translator, metadata: AuditMetadata): string {
	const maxRequests = numeric(metadata, 'maxRequests');
	const windowSeconds = numeric(metadata, 'windowSeconds');
	if (!flag(metadata, 'enabled') || maxRequests === null || windowSeconds === null) return t('audit.change.noLimit');
	return t('audit.change.rateLimit', { count: maxRequests, seconds: windowSeconds });
}

/** What changed in an update of a template, component or brand kit. */
function updateChange(t: Translator, metadata: AuditMetadata): string | null {
	const previousName = text(metadata, 'previousName');
	if (previousName !== null) return t('audit.change.renamed', { previous: previousName });
	const variable = text(metadata, 'variable');
	if (variable !== null) {
		const renamedTo = text(metadata, 'renamedTo');
		if (renamedTo !== null) return t('audit.change.variableRenamed', { to: renamedTo, variable });
		if (flag(metadata, 'fallbackChanged')) return t('audit.change.fallbackChanged', { variable });
	}
	if (flag(metadata, 'settingsChanged')) return t('audit.change.settingsEdited');
	return flag(metadata, 'documentChanged') ? t('audit.change.contentEdited') : null;
}

/** The page of a template, component or brand kit; `null` for other resources. */
function resourceHref(resourceType: string, resourceId: string): string | null {
	switch (resourceType) {
		case 'template':
			return templatePath(resourceId);
		case 'component':
			return componentPath(resourceId);
		case 'brand_kit':
			return brandKitPath(resourceId);
		default:
			return null;
	}
}

/**
 * Describes an event: what it happened to, what changed, a link to the
 * template, component or brand kit while it exists, and the labeled details.
 *
 * @param t - The translator of the request.
 * @param event - A stored event.
 * @param names - Member and API key names, and the locale for dates and sizes.
 */
export function describeAuditEvent(t: Translator, event: AuditEvent, names: AuditNames): AuditEventDescription {
	const { metadata } = event;
	const member = (userId: string | null) => (userId === null ? null : (names.members.get(userId) ?? t('audit.formerMember')));
	const role = ROLES.find(value => value === text(metadata, 'role'));
	const roleText = role ? t(`roles.${role}`) : null;
	const name = text(metadata, 'name');

	let subject: string | null = name;
	let change: string | null = null;
	switch (event.action) {
		case 'template.updated':
		case 'component.updated':
		case 'brand_kit.updated':
			change = updateChange(t, metadata);
			break;
		case 'template.published': {
			const version = numeric(metadata, 'version');
			change = version === null ? null : t('audit.change.version', { version });
			break;
		}
		case 'api_key.created': {
			const scope = API_KEY_SCOPES.find(value => value === text(metadata, 'scope'));
			const expiresAt = text(metadata, 'expiresAt');
			const expires =
				expiresAt === null ? t('audit.change.neverExpires') : t('audit.change.expires', { date: new Intl.DateTimeFormat(names.locale, { dateStyle: 'medium' }).format(new Date(expiresAt)) });
			change = scope ? `${t(`apiKeys.scope.${scope}`)} · ${expires}` : expires;
			break;
		}
		case 'api_key.revoked':
			subject = name ?? names.keys.get(event.resourceId) ?? null;
			break;
		case 'api_key.rate_limit_changed':
			subject = names.keys.get(event.resourceId) ?? null;
			change = rateLimitText(t, metadata);
			break;
		case 'workspace.rate_limit_changed':
			change = rateLimitText(t, metadata);
			break;
		case 'asset_folder.renamed':
			change = updateChange(t, metadata);
			break;
		case 'asset_folder.deleted': {
			const deletedImages = numeric(metadata, 'deletedImages');
			change = deletedImages === null || deletedImages === 0 ? null : t('audit.change.imagesDeleted', { count: deletedImages });
			break;
		}
		case 'asset.uploaded': {
			const sizeBytes = numeric(metadata, 'sizeBytes');
			change = [text(metadata, 'contentType'), sizeBytes === null ? null : formatBytes(names.locale, sizeBytes)].filter(Boolean).join(' · ') || null;
			break;
		}
		case 'invitation.sent':
			subject = text(metadata, 'email');
			change = roleText;
			break;
		case 'member.role_changed':
			subject = member(text(metadata, 'userId'));
			change = roleText && t('audit.change.newRole', { role: roleText });
			break;
		case 'member.removed':
			subject = member(text(metadata, 'userId'));
			break;
		case 'workspace.ownership_transferred': {
			const previous = member(text(metadata, 'previousOwnerId'));
			subject = member(text(metadata, 'userId'));
			change = previous && t('audit.change.ownershipFrom', { previous });
			break;
		}
	}

	const href = !event.resourceExists ? null : resourceHref(event.resourceType, event.resourceId);
	const resource = resourceLabel(t, event.resourceType);
	const rows: AuditDetailRow[] = [{ label: t('audit.detail.resource'), value: resource }];
	if (subject !== null) rows.push({ label: t('audit.detail.name'), value: subject });
	if (change !== null) rows.push({ label: t('audit.detail.change'), value: change });
	rows.push({ label: t('audit.detail.resourceId'), value: event.resourceId });

	return { change, href, resource, rows, subject };
}
