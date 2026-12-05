'use client';

import { useTranslation } from '@templr/i18n/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import { useQueryState } from 'nuqs';
import type { ReactNode } from 'react';
import { MEMBERS_TABS, type MembersTab, membersTabParam } from '../search-params';

interface MembersTabsProps {
	/** The pending invitations table. */
	readonly invitations: ReactNode;
	/** How many invitations are pending. */
	readonly invitationsCount: number;
	/** The members table, with its pagination. */
	readonly members: ReactNode;
	/** How many members the workspace has. */
	readonly membersCount: number;
}

function isMembersTab(value: string): value is MembersTab {
	return MEMBERS_TABS.some(tab => tab === value);
}

/** A tab's label with its count. */
function TabLabel({ count, label }: { readonly count: number; readonly label: string }) {
	return (
		<>
			{label}
			<span className='font-mono text-xs text-muted-foreground tabular-nums'>{count}</span>
		</>
	);
}

/**
 * The members and the pending invitations of the workspace, one table at a
 * time. The open tab is kept in the URL (`?tab=invitations`); both tables are
 * rendered on the server, so switching needs no request.
 */
export function MembersTabs({ invitations, invitationsCount, members, membersCount }: MembersTabsProps) {
	const { t } = useTranslation();
	const [tab, setTab] = useQueryState('tab', membersTabParam);

	return (
		<Tabs className='gap-4' onValueChange={value => typeof value === 'string' && isMembersTab(value) && setTab(value === 'members' ? null : value)} value={tab}>
			<TabsList aria-label={t('members.tabs.label')} variant='line'>
				<TabsTrigger value='members'>
					<TabLabel count={membersCount} label={t('members.tabs.members')} />
				</TabsTrigger>
				<TabsTrigger value='invitations'>
					<TabLabel count={invitationsCount} label={t('members.tabs.invitations')} />
				</TabsTrigger>
			</TabsList>
			<TabsContent className='flex flex-col gap-4' value='members'>
				{members}
			</TabsContent>
			<TabsContent value='invitations'>{invitations}</TabsContent>
		</Tabs>
	);
}
