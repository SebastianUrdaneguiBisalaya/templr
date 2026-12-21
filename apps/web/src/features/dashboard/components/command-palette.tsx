'use client';

import { useTranslation } from '@templr/i18n/react';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@templr/ui/components/command';
import { Kbd, KbdGroup } from '@templr/ui/components/kbd';
import { SidebarMenuButton, SidebarMenuItem } from '@templr/ui/components/sidebar';
import { useHotkeys } from '@usehotkeys/react';
import { ArrowDownIcon, ArrowUpIcon, CornerDownLeftIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { navItems, navPermission } from '../navigation';
import { HotkeyHint } from './hotkey-hint';
import { useGuardedNavigate } from './unsaved-changes';

/** The shortcut that opens the palette. */
export const COMMAND_PALETTE_HOTKEY = 'mod+k';

interface CommandPaletteProps {
	/** Whether billing is enabled on the instance. */
	readonly billingEnabled: boolean;
	/** Whether the user has an active workspace. */
	readonly hasWorkspace: boolean;
}

/**
 * The sidebar entry that opens the command palette, and the palette itself:
 * quick navigation to the platform pages. Opens on click or with `⌘K` / `Ctrl+K`.
 */
export function CommandPalette({ billingEnabled, hasWorkspace }: CommandPaletteProps) {
	const { t } = useTranslation();
	const navigate = useGuardedNavigate();
	const [open, setOpen] = useState(false);

	useHotkeys(
		COMMAND_PALETTE_HOTKEY,
		event => {
			event.preventDefault();
			setOpen(current => !current);
		},
		{ ignoreInputs: false, label: t('dashboard.commandPalette.title') }
	);

	function go(href: string) {
		setOpen(false);
		navigate(href);
	}

	return (
		<SidebarMenuItem>
			<SidebarMenuButton className='bg-sidebar-accent text-sidebar-accent-foreground' onClick={() => setOpen(true)} tooltip={t('dashboard.commandPalette.trigger')}>
				<SearchIcon />
				<span>{t('dashboard.commandPalette.trigger')}</span>
				<HotkeyHint className='ml-auto group-data-[collapsible=icon]:hidden' combo={COMMAND_PALETTE_HOTKEY} />
			</SidebarMenuButton>
			<CommandDialog description={t('dashboard.commandPalette.description')} onOpenChange={setOpen} open={open} title={t('dashboard.commandPalette.title')}>
				<Command>
					<CommandInput placeholder={t('dashboard.commandPalette.placeholder')} />
					<CommandList>
						<CommandEmpty>{t('dashboard.commandPalette.empty')}</CommandEmpty>
						<CommandGroup heading={t('dashboard.commandPalette.navigation')}>
							{navItems(billingEnabled).map(item => (
								<PermissionGate key={item.href} permission={navPermission(item, hasWorkspace)}>
									<CommandItem onSelect={() => go(item.href)} value={t(`dashboard.nav.${item.label}`)}>
										<item.icon />
										<span>{t(`dashboard.nav.${item.label}`)}</span>
									</CommandItem>
								</PermissionGate>
							))}
						</CommandGroup>
					</CommandList>
					<div className='flex items-center justify-between gap-4 border-t px-3 py-2 text-xs text-muted-foreground'>
						<span className='flex items-center gap-1.5'>
							<KbdGroup>
								<Kbd>
									<ArrowUpIcon />
								</Kbd>
								<Kbd>
									<ArrowDownIcon />
								</Kbd>
							</KbdGroup>
							{t('dashboard.commandPalette.hints.navigate')}
						</span>
						<div className='flex items-center gap-4'>
							<span className='flex items-center gap-1.5'>
								<Kbd>
									<CornerDownLeftIcon />
								</Kbd>
								{t('dashboard.commandPalette.hints.open')}
							</span>
							<span className='flex items-center gap-1.5'>
								<Kbd>Esc</Kbd>
								{t('dashboard.commandPalette.hints.close')}
							</span>
						</div>
					</div>
				</Command>
			</CommandDialog>
		</SidebarMenuItem>
	);
}
