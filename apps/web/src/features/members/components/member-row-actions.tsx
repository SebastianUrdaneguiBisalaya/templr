'use client';

import type { WorkspaceRole } from '@templr/auth/permissions';
import { workspaceRoleSchema } from '@templr/auth/workspaces/schemas';
import { useTranslation } from '@templr/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@templr/ui/components/alert-dialog';
import { Button } from '@templr/ui/components/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from '@templr/ui/components/dropdown-menu';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { EllipsisIcon, ShieldIcon, UserMinusIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useCan } from '@/features/permissions/schema';
import { removeMemberAction, updateMemberRoleAction } from '@/lib/workspaces/actions';

interface MemberRowActionsProps {
	/** Whether the user may make others owners: only owners can. */
	readonly canAssignOwner: boolean;
	readonly memberId: string;
	/** The member's name, or their email without one. */
	readonly memberName: string;
	/** The member's current role. */
	readonly role: WorkspaceRole;
	readonly workspaceId: string;
}

/** A pending confirmation: a new role, or the removal. */
type Confirmation = { readonly kind: 'remove' } | { readonly kind: 'role'; readonly role: WorkspaceRole } | null;

/**
 * The actions of a member row: change the role and remove the member, each
 * after a confirmation. Only roles that can update or delete members see them.
 */
export function MemberRowActions({ canAssignOwner, memberId, memberName, role, workspaceId }: MemberRowActionsProps) {
	const { t } = useTranslation();
	const canUpdate = useCan('update', { type: 'member' });
	const canDelete = useCan('delete', { type: 'member' });
	const [confirmation, setConfirmation] = useState<Confirmation>(null);
	const [pending, startTransition] = useTransition();
	const roles = workspaceRoleSchema.options.filter(option => canAssignOwner || option !== 'owner');

	if (!canUpdate && !canDelete) return null;

	function onSelectRole(value: string) {
		const parsed = workspaceRoleSchema.safeParse(value);
		if (parsed.success && parsed.data !== role) setConfirmation({ kind: 'role', role: parsed.data });
	}

	function confirm() {
		const current = confirmation;
		if (current === null) return;
		startTransition(async () => {
			if (current.kind === 'role') {
				const updated = await updateMemberRoleAction(workspaceId, memberId, current.role);
				if (!updated.ok) {
					toast.add({ title: updated.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('members.role.failed'), type: 'error' });
					return;
				}
				toast.add({ title: t('members.role.done', { name: memberName, role: t(`roles.${current.role}`) }), type: 'success' });
			} else {
				const removed = await removeMemberAction(workspaceId, memberId);
				if (!removed.ok) {
					toast.add({ title: t('members.remove.failed'), type: 'error' });
					return;
				}
				toast.add({ title: t('members.remove.done', { name: memberName }), type: 'success' });
			}
			setConfirmation(null);
		});
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('members.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					{canUpdate && (
						<DropdownMenuSub>
							<DropdownMenuSubTrigger>
								<ShieldIcon />
								{t('members.role.action')}
							</DropdownMenuSubTrigger>
							<DropdownMenuSubContent>
								<DropdownMenuRadioGroup onValueChange={onSelectRole} value={role}>
									{roles.map(option => (
										<DropdownMenuRadioItem className='capitalize' key={option} value={option}>
											{t(`roles.${option}`)}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					)}
					{canUpdate && canDelete && <DropdownMenuSeparator />}
					{canDelete && (
						<DropdownMenuItem onClick={() => setConfirmation({ kind: 'remove' })} variant='destructive'>
							<UserMinusIcon />
							{t('members.remove.action')}
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			<AlertDialog onOpenChange={open => !open && setConfirmation(null)} open={confirmation !== null}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmation?.kind === 'role' ? t('members.role.title', { name: memberName, role: t(`roles.${confirmation.role}`) }) : t('members.remove.title', { name: memberName })}
						</AlertDialogTitle>
						<AlertDialogDescription>{confirmation?.kind === 'role' ? t('members.role.description') : t('members.remove.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('members.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={confirm} variant={confirmation?.kind === 'remove' ? 'destructive' : 'default'}>
							{pending && <Spinner data-icon='inline-start' />}
							{confirmation?.kind === 'role' ? t('members.role.confirm') : t('members.remove.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
