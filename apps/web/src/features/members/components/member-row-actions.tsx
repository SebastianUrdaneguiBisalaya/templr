'use client';

import type { WorkspaceRole } from '@templr/auth/permissions';
import { type AssignableRole, assignableRoleSchema } from '@templr/auth/workspaces/schemas';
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
import { CrownIcon, EllipsisIcon, ShieldIcon, UserMinusIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useCan } from '@/features/permissions/schema';
import { removeMemberAction, transferOwnershipAction, updateMemberRoleAction } from '@/lib/workspaces/actions';

interface MemberRowActionsProps {
	/** Whether the user may transfer the workspace to this member: only the owner can. */
	readonly canTransfer: boolean;
	readonly memberId: string;
	/** The member's name, or their email without one. */
	readonly memberName: string;
	/** The member's current role. */
	readonly role: WorkspaceRole;
	readonly workspaceId: string;
}

/** A pending confirmation: a new role, or the removal. */
type Confirmation = { readonly kind: 'remove' } | { readonly kind: 'role'; readonly role: AssignableRole } | { readonly kind: 'transfer' } | null;

/**
 * The actions of a member row: change the role and remove the member, each
 * after a confirmation. Only roles that can update or delete members see them.
 * The owner role is never offered: a workspace has a single owner, who can
 * transfer it to the member instead.
 */
export function MemberRowActions({ canTransfer, memberId, memberName, role, workspaceId }: MemberRowActionsProps) {
	const { t } = useTranslation();
	const canUpdate = useCan('update', { type: 'member' });
	const canDelete = useCan('delete', { type: 'member' });
	const [confirmation, setConfirmation] = useState<Confirmation>(null);
	const [pending, startTransition] = useTransition();
	const roles = assignableRoleSchema.options;

	if (!canUpdate && !canDelete && !canTransfer) return null;

	function onSelectRole(value: string) {
		const parsed = assignableRoleSchema.safeParse(value);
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
			} else if (current.kind === 'transfer') {
				const transferred = await transferOwnershipAction(workspaceId, memberId);
				if (!transferred.ok) {
					toast.add({ title: transferred.error.code === 'quota_exceeded' ? t('members.transfer.quotaExceeded') : t('members.transfer.failed'), type: 'error' });
					return;
				}
				toast.add({ title: t('members.transfer.done', { name: memberName }), type: 'success' });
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

	const confirmationTitle =
		confirmation?.kind === 'role'
			? t('members.role.title', { name: memberName, role: t(`roles.${confirmation.role}`) })
			: t(confirmation?.kind === 'transfer' ? 'members.transfer.title' : 'members.remove.title', { name: memberName });
	const confirmationKey = confirmation?.kind === 'role' ? 'role' : confirmation?.kind === 'transfer' ? 'transfer' : 'remove';
	const confirmationText = { confirm: t(`members.${confirmationKey}.confirm`), description: t(`members.${confirmationKey}.description`) };

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('members.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end' className='min-w-45'>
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
					{canTransfer && (
						<DropdownMenuItem onClick={() => setConfirmation({ kind: 'transfer' })}>
							<CrownIcon />
							{t('members.transfer.action')}
						</DropdownMenuItem>
					)}
					{(canUpdate || canTransfer) && canDelete && <DropdownMenuSeparator />}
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
						<AlertDialogTitle>{confirmationTitle}</AlertDialogTitle>
						<AlertDialogDescription>{confirmationText.description}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('members.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={confirm} variant={confirmation?.kind === 'remove' ? 'destructive' : 'default'}>
							{pending && <Spinner data-icon='inline-start' />}
							{confirmationText.confirm}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
