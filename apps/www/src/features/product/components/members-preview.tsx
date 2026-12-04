'use client';

import { useTranslation } from '@templr/i18n/react';
import { Avatar, AvatarFallback } from '@templr/ui/components/avatar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { RoleBadge } from '@/features/teams/components/role-badge';

const MEMBERS = [
	{ email: 'john.doe@lumora.example', role: 'owner' },
	{ email: 'john.doe@northwind.example', role: 'editor' },
	{ email: 'john.doe@acme.example', role: 'viewer' },
] as const;

/** The members table of a workspace. */
export function MembersPreview() {
	const { t } = useTranslation();

	return (
		<div className='px-2 py-1'>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{t('members.columns.member')}</TableHead>
						<TableHead>{t('members.columns.role')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{MEMBERS.map(member => (
						<TableRow key={member.email}>
							<TableCell>
								<div className='flex items-center gap-3'>
									<Avatar className='size-8'>
										<AvatarFallback>J</AvatarFallback>
									</Avatar>
									<div className='min-w-0'>
										<p className='truncate font-medium'>John Doe</p>
										<p className='truncate text-xs text-muted-foreground'>{member.email}</p>
									</div>
								</div>
							</TableCell>
							<TableCell>
								<RoleBadge role={member.role} />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
