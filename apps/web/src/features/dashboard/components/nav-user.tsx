'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@templr/ui/components/avatar';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@templr/ui/components/sidebar';
import { useCurrentUser } from '@/lib/current-user';

/** Up to two initials of a name: `John Doe` → `JD`. */
function initialsOf(name: string): string {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map(part => part.charAt(0).toUpperCase())
		.join('');
}

/** The signed-in user at the bottom of the sidebar: avatar, name and email. */
export function NavUser() {
	const user = useCurrentUser();
	const initials = initialsOf(user.name) || user.email.charAt(0).toUpperCase();

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton size='lg' tooltip={user.name || user.email}>
					<Avatar className='size-8 rounded-lg'>
						{user.image && <AvatarImage alt={user.name} src={user.image} />}
						<AvatarFallback className='rounded-lg'>{initials}</AvatarFallback>
					</Avatar>
					<div className='grid flex-1 text-left text-sm leading-tight'>
						<span className='truncate font-medium'>{user.name}</span>
						<span className='truncate text-xs text-muted-foreground'>{user.email}</span>
					</div>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
