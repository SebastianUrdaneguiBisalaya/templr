'use client';

import { useTranslation } from '@templr/i18n/react';
import { Avatar, AvatarFallback } from '@templr/ui/components/avatar';
import { Kbd } from '@templr/ui/components/kbd';
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarTrigger,
} from '@templr/ui/components/sidebar';
import { BlocksIcon, ChevronsUpDownIcon, CreditCardIcon, FileTextIcon, ImageIcon, KeyRoundIcon, SearchIcon, SettingsIcon, UsersIcon } from 'lucide-react';
import Image from 'next/image';

/** The main navigation of the app, in the order of its sidebar. */
const NAV_ITEMS = [
	{ icon: FileTextIcon, label: 'templates' },
	{ icon: BlocksIcon, label: 'components' },
	{ icon: ImageIcon, label: 'assets' },
	{ icon: KeyRoundIcon, label: 'apiKeys' },
	{ icon: UsersIcon, label: 'members' },
	{ icon: SettingsIcon, label: 'settings' },
	{ icon: CreditCardIcon, label: 'billing' },
] as const;

/** The sidebar of the app: logo, workspace, search, navigation and user. */
export function MockupSidebar() {
	const { t } = useTranslation();

	return (
		// `collapsible='none'` keeps it inside the mockup instead of fixed to the screen.
		<Sidebar collapsible='none' className='shrink-0 p-2'>
			<SidebarHeader>
				<div className='flex h-8 items-center justify-between gap-2 pl-2'>
					<div className='flex items-center gap-2'>
						<Image src='/logo.png' alt='' width={20} height={20} className='size-5 invert' />
						<span className='font-mono text-lg font-medium tracking-tight'>Templr</span>
					</div>
					<SidebarTrigger />
				</div>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton size='lg'>
							<div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground'>LM</div>
							<div className='grid flex-1 text-left text-sm leading-tight'>
								<span className='truncate text-xs text-muted-foreground'>{t('dashboard.workspace.label')}</span>
								<span className='truncate font-medium'>{t('landing.hero.mockup.workspace')}</span>
							</div>
							<ChevronsUpDownIcon className='ml-auto' />
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
				<SidebarGroup className='p-0'>
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton className='bg-sidebar-accent text-sidebar-accent-foreground'>
									<SearchIcon />
									<span>{t('dashboard.commandPalette.trigger')}</span>
									<Kbd className='ml-auto'>⌘K</Kbd>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupContent>
						<SidebarMenu>
							{NAV_ITEMS.map(item => (
								<SidebarMenuItem key={item.label}>
									<SidebarMenuButton isActive={item.label === 'templates'}>
										<item.icon />
										<span>{t(`dashboard.nav.${item.label}`)}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton size='lg'>
							<Avatar className='size-8'>
								<AvatarFallback>JD</AvatarFallback>
							</Avatar>
							<div className='grid flex-1 text-left text-sm leading-tight'>
								<span className='truncate font-medium'>{t('landing.hero.mockup.userName')}</span>
								<span className='truncate text-xs text-muted-foreground'>{t('landing.hero.mockup.userEmail')}</span>
							</div>
							<ChevronsUpDownIcon className='ml-auto' />
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
		</Sidebar>
	);
}
