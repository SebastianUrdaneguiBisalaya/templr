'use client';

import { LOCALES, type Locale, localeSchema, serializeLocaleCookie } from '@templr/i18n';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { Avatar, AvatarFallback, AvatarImage } from '@templr/ui/components/avatar';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from '@templr/ui/components/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@templr/ui/components/sidebar';
import { toast } from '@templr/ui/components/toast';
import { ChevronsUpDownIcon, CreditCardIcon, LanguagesIcon, LogOutIcon, SettingsIcon, SunMoonIcon } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { z } from 'zod';
import { AUTH_PATHS } from '@/features/auth/paths';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { SETTINGS_PATH } from '@/features/settings/paths';
import { authClient } from '@/lib/auth-client';
import { useCurrentUser } from '@/lib/current-user';
import { initialsOf } from '../initials';
import { withoutLocale } from '../navigation';
import { useGuardedNavigate } from './unsaved-changes';

/** The themes the user can choose; `system` follows the operating system. */
const THEMES = ['light', 'dark', 'system'] as const;

const themeSchema = z.enum(THEMES);

/** The billing page: a full page outside the dashboard. */
const BILLING_PATH = '/billing';

interface NavUserProps {
	/** Whether billing is enabled on the instance; its entry is shown to workspace owners only. */
	readonly billingEnabled: boolean;
}

/**
 * The signed-in user at the bottom of the sidebar. Clicking it opens a menu
 * with the settings, billing, the theme, the language and sign out.
 */
export function NavUser({ billingEnabled }: NavUserProps) {
	const { t } = useTranslation();
	const user = useCurrentUser();
	const locale = useLocale();
	const { isMobile } = useSidebar();
	const { setTheme, theme } = useTheme();
	const router = useRouter();
	const navigate = useGuardedNavigate();
	const pathname = usePathname();
	const initials = initialsOf(user.name) || user.email.charAt(0).toUpperCase();

	function changeTheme(value: string) {
		const parsed = themeSchema.safeParse(value);
		if (parsed.success) setTheme(parsed.data);
	}

	/** Saves the language in the cookie the proxy reads and reloads the page without a locale prefix, so it renders in the new one. */
	function changeLanguage(value: string) {
		const parsed = localeSchema.safeParse(value);
		if (!parsed.success || parsed.data === locale) return;
		// The proxy reads this cookie; a full reload applies the new language everywhere.
		document.cookie = serializeLocaleCookie(parsed.data);
		window.location.assign(withoutLocale(pathname));
	}

	async function signOut() {
		const { error } = await authClient.signOut();
		if (error) {
			toast.add({ title: t('dashboard.user.signOutFailed'), type: 'error' });
			return;
		}
		router.replace(AUTH_PATHS.signIn);
		router.refresh();
	}

	/** Avatar, name and email: shown in the sidebar and at the top of the menu. */
	const profile = (
		<>
			<Avatar className='size-8'>
				{user.image && <AvatarImage alt={user.name} src={user.image} />}
				<AvatarFallback>{initials}</AvatarFallback>
			</Avatar>
			<div className='grid flex-1 text-left text-sm leading-tight'>
				<span className='truncate font-medium'>{user.name}</span>
				<span className='truncate text-xs text-muted-foreground'>{user.email}</span>
			</div>
		</>
	);

	const languageNames: Readonly<Record<Locale, string>> = { en: t('dashboard.user.languages.en'), es: t('dashboard.user.languages.es') };

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger render={<SidebarMenuButton size='lg' tooltip={user.name || user.email} />}>
						{profile}
						<ChevronsUpDownIcon className='ml-auto' />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end' className='min-w-56' side={isMobile ? 'bottom' : 'right'}>
						<DropdownMenuGroup>
							<DropdownMenuLabel className='flex items-center gap-2 font-normal text-foreground'>{profile}</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem onClick={() => navigate(SETTINGS_PATH)}>
								<SettingsIcon />
								{t('dashboard.user.settings')}
							</DropdownMenuItem>
							{billingEnabled && (
								<PermissionGate permission={{ action: 'manage', resource: 'billing' }}>
									<DropdownMenuItem onClick={() => navigate(BILLING_PATH)}>
										<CreditCardIcon />
										{t('dashboard.user.billing')}
									</DropdownMenuItem>
								</PermissionGate>
							)}
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<SunMoonIcon />
									{t('dashboard.user.theme')}
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent>
									<DropdownMenuRadioGroup onValueChange={changeTheme} value={theme ?? 'system'}>
										{THEMES.map(value => (
											<DropdownMenuRadioItem key={value} value={value}>
												{t(`dashboard.user.themes.${value}`)}
											</DropdownMenuRadioItem>
										))}
									</DropdownMenuRadioGroup>
								</DropdownMenuSubContent>
							</DropdownMenuSub>
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<LanguagesIcon />
									{t('dashboard.user.language')}
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent>
									<DropdownMenuRadioGroup onValueChange={changeLanguage} value={locale}>
										{LOCALES.map(value => (
											<DropdownMenuRadioItem key={value} value={value}>
												{languageNames[value]}
											</DropdownMenuRadioItem>
										))}
									</DropdownMenuRadioGroup>
								</DropdownMenuSubContent>
							</DropdownMenuSub>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={signOut}>
							<LogOutIcon />
							{t('dashboard.user.signOut')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
