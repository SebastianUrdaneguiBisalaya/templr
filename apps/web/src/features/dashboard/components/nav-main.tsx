'use client';

import { useTranslation } from '@templr/i18n/react';
import { SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@templr/ui/components/sidebar';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { isActive, NAV_ITEMS } from '../navigation';

/** The main navigation of the sidebar, with the current page highlighted. */
export function NavMain() {
	const { t } = useTranslation();
	const pathname = usePathname();

	return (
		<SidebarGroup>
			<SidebarGroupContent>
				<SidebarMenu>
					{NAV_ITEMS.map(item => {
						const label = t(`dashboard.nav.${item.label}`);
						return (
							<PermissionGate key={item.href} permission={item.permission}>
								<SidebarMenuItem>
									<SidebarMenuButton isActive={isActive(item, pathname)} render={<Link href={item.href} />} tooltip={label}>
										<item.icon />
										<span>{label}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							</PermissionGate>
						);
					})}
				</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}
