/**
 * The pages of the platform, shown in the sidebar, the command palette and
 * the breadcrumbs. Paths have no locale prefix: the proxy serves them in the
 * user's locale.
 *
 * @module
 */

import { isLocale } from '@templr/i18n';
import { BlocksIcon, FileTextIcon, ImageIcon, KeyRoundIcon, LayoutDashboardIcon, type LucideIcon, SettingsIcon, UsersIcon } from 'lucide-react';
import type { AppPermission } from '@/features/permissions/schema';

/** A page of the main navigation. */
export interface NavItem {
	readonly href: string;
	readonly icon: LucideIcon;
	/** Key of its label under `dashboard.nav`. */
	readonly label: 'apiKeys' | 'assets' | 'components' | 'dashboard' | 'members' | 'settings' | 'templates';
	/** Shown only to roles with this permission in the active workspace; everyone otherwise. */
	readonly permission?: AppPermission;
	/** Shown to everyone while the user has no workspace, whatever {@link permission} says. */
	readonly visibleWithoutWorkspace?: boolean;
}

/** The main navigation, in sidebar order. */
export const NAV_ITEMS: readonly NavItem[] = [
	{ href: '/dashboard', icon: LayoutDashboardIcon, label: 'dashboard' },
	{ href: '/templates', icon: FileTextIcon, label: 'templates' },
	{ href: '/components', icon: BlocksIcon, label: 'components' },
	{ href: '/assets', icon: ImageIcon, label: 'assets' },
	{ href: '/api-keys', icon: KeyRoundIcon, label: 'apiKeys', permission: { action: 'read', resource: 'apiKey' } },
	{ href: '/members', icon: UsersIcon, label: 'members' },
	{ href: '/settings', icon: SettingsIcon, label: 'settings', permission: { action: 'update', resource: 'organization' }, visibleWithoutWorkspace: true },
];

/**
 * The permission that shows `item`, or none to always show it.
 *
 * @param item - A navigation item.
 * @param hasWorkspace - Whether the user has an active workspace.
 */
export function navPermission(item: NavItem, hasWorkspace: boolean): AppPermission | undefined {
	return !hasWorkspace && item.visibleWithoutWorkspace ? undefined : item.permission;
}

/**
 * `pathname` without its locale prefix: `/es/templates/1` → `/templates/1`.
 *
 * @param pathname - The URL path.
 */
export function withoutLocale(pathname: string): string {
	const [, first = ''] = pathname.split('/');
	return isLocale(first) ? pathname.slice(first.length + 1) || '/' : pathname;
}

/**
 * Whether `item` is the current page or one of its children.
 *
 * @param item - A navigation item.
 * @param pathname - The URL path, with or without a locale prefix.
 */
export function isActive(item: NavItem, pathname: string): boolean {
	const path = withoutLocale(pathname);
	return path === item.href || path.startsWith(`${item.href}/`);
}
