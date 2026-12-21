'use client';

import { useTranslation } from '@templr/i18n/react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { CheckIcon, ChevronsUpDownIcon, MinusIcon } from 'lucide-react';
import { useState } from 'react';
import { type Role, RoleBadge } from './role-badge';

/** The roles of a workspace, from the one that can do the most. */
const ROLES: readonly Role[] = ['owner', 'admin', 'editor', 'viewer'];

/** Fake workspaces of the same account, each with a different role. */
const WORKSPACES = [
	{ initials: 'LM', name: 'Lumora Marketing', role: 'owner' },
	{ initials: 'FA', name: 'Fjord Agency', role: 'admin' },
	{ initials: 'NS', name: 'Northwind Studio', role: 'editor' },
	{ initials: 'A', name: 'Acme', role: 'viewer' },
] as const;

/** Who may do what, as `packages/auth` defines it. */
const ABILITIES = [
	{ key: 'view', roles: ['owner', 'admin', 'editor', 'viewer'] },
	{ key: 'edit', roles: ['owner', 'admin', 'editor'] },
	{ key: 'members', roles: ['owner', 'admin'] },
	{ key: 'apiKeys', roles: ['owner', 'admin'] },
	{ key: 'audit', roles: ['owner', 'admin'] },
	{ key: 'billing', roles: ['owner'] },
] as const;

/**
 * The workspaces of an account, drawn like the app's workspace switcher, and
 * the permissions of each role. Selecting a workspace highlights its role.
 */
export function Teams() {
	const { t } = useTranslation();
	const [selected, setSelected] = useState<(typeof WORKSPACES)[number]>(WORKSPACES[0]);
	const highlight = (role: Role) => (role === selected.role ? 'bg-butter/40' : '');

	return (
		<div className='grid gap-px overflow-hidden rounded-[22px] border border-line-strong bg-line-strong lg:grid-cols-[1fr_1.35fr]'>
			<div className='flex min-w-0 flex-col gap-4 bg-pink p-7 md:p-10'>
				<ul className='app-ui flex flex-col gap-1 rounded-xl border bg-background p-2'>
					{WORKSPACES.map(workspace => (
						<li key={workspace.name}>
							<button
								aria-pressed={workspace === selected}
								className='flex w-full cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm transition-colors hover:bg-accent aria-pressed:bg-accent'
								onClick={() => setSelected(workspace)}
								type='button'
							>
								<span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary font-medium text-sidebar-primary-foreground'>{workspace.initials}</span>
								<span className='grid min-w-0 flex-1 leading-tight'>
									<span className='truncate text-xs text-muted-foreground'>{t('dashboard.workspace.label')}</span>
									<span className='truncate font-medium'>{workspace.name}</span>
								</span>
								<RoleBadge role={workspace.role} />
								<ChevronsUpDownIcon aria-hidden className='size-4 shrink-0' />
							</button>
						</li>
					))}
				</ul>
				<p className='text-sm text-ink-soft'>{t('landing.teams.note')}</p>
			</div>
			<div className='flex min-w-0 flex-col justify-between bg-paper'>
				<div className='app-ui p-4'>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t('landing.teams.can')}</TableHead>
								{ROLES.map(role => (
									<TableHead className={`text-center ${highlight(role)}`} key={role}>
										<RoleBadge role={role} />
									</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{ABILITIES.map(ability => (
								<TableRow key={ability.key}>
									<TableCell className='py-3.5 whitespace-normal'>{t(`landing.teams.abilities.${ability.key}`)}</TableCell>
									{ROLES.map(role => {
										const allowed = ability.roles.some(allowedRole => allowedRole === role);
										return (
											<TableCell className={`text-center transition-colors ${highlight(role)}`} key={role}>
												{allowed ? <CheckIcon aria-hidden className='mx-auto size-4' /> : <MinusIcon aria-hidden className='mx-auto size-4 text-muted-foreground' />}
												<span className='sr-only'>{t(allowed ? 'landing.teams.yes' : 'landing.teams.no')}</span>
											</TableCell>
										);
									})}
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
				<p className='border-t border-line px-6 py-4 font-mono text-[11.5px] text-muted'>{t('landing.teams.caption')}</p>
			</div>
		</div>
	);
}
