'use client';

import { Sidebar, SidebarContent, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarMenuSkeleton, SidebarRail, SidebarTrigger } from '@templr/ui/components/sidebar';
import { Logo, LogoMark } from '@/features/brand/logo';
import { NAV_ITEMS } from '../navigation';

/** The sidebar while the session loads: logo, toggle and one placeholder per page. */
export function AppSidebarSkeleton() {
	return (
		<Sidebar collapsible='icon'>
			<SidebarHeader>
				<div className='flex h-8 items-center justify-between gap-2 pl-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0'>
					<div className='flex items-center gap-2 group-data-[collapsible=icon]:hidden'>
						<LogoMark />
						<Logo />
					</div>
					<SidebarTrigger />
				</div>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarMenu>
						{NAV_ITEMS.filter(item => !item.requiresBilling).map(item => (
							<SidebarMenuItem key={item.href}>
								<SidebarMenuSkeleton showIcon />
							</SidebarMenuItem>
						))}
					</SidebarMenu>
				</SidebarGroup>
			</SidebarContent>
			<SidebarRail />
		</Sidebar>
	);
}
