import { can, parseRoles, type WorkspaceRole } from '@templr/auth/permissions';
import { Avatar, AvatarFallback, AvatarImage } from '@templr/ui/components/avatar';
import { Badge } from '@templr/ui/components/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { getLocale, getT } from '@/lib/i18n';
import { getSession } from '@/lib/session';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { workspacesForRequest } from '@/lib/workspaces/server';
import { CancelInvitationButton } from './cancel-invitation-button';
import { InviteMemberDialog } from './invite-member-dialog';
import { MemberRowActions } from './member-row-actions';

/** The status of an invitation that can still be accepted. */
const PENDING = 'pending';

/**
 * The members page body: the members of the active workspace with their role
 * and, for owners and admins, "Invite" and the pending invitations. It reads
 * the request, so the page renders it inside `<Suspense>`.
 */
export async function MembersContent() {
	const t = await getT();
	const locale = await getLocale();
	const session = await getSession();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace || !session.ok) return null;

	const isOwner = workspace.roles.includes('owner');
	const canInvite = can(workspace.roles, { invitation: ['create'] });
	const [members, invitations] = await Promise.all([workspacesForRequest.listMembers(workspace.id), canInvite ? workspacesForRequest.listInvitations(workspace.id) : null]);
	const pending = invitations?.ok ? invitations.data.filter(invitation => invitation.status === PENDING) : [];
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const roleLabel = (roles: readonly WorkspaceRole[]) => roles.map(role => t(`roles.${role}`)).join(', ');

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('members.title')}</h1>
				<PermissionGate permission={{ action: 'create', resource: 'invitation' }}>
					<InviteMemberDialog canInviteOwners={isOwner} workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			{!members.ok ? (
				<p className='text-sm text-destructive'>{t('members.loadFailed')}</p>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('members.columns.member')}</TableHead>
							<TableHead>{t('members.columns.role')}</TableHead>
							<TableHead>{t('members.columns.joined')}</TableHead>
							<TableHead className='w-12'>
								<span className='sr-only'>{t('members.actions')}</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{members.data.map(member => {
							const roles = parseRoles(member.role);
							const isSelf = member.userId === session.data.user.id;
							// Only owners manage owners, and nobody changes or removes themselves here.
							const manageable = !isSelf && (isOwner || !roles.includes('owner'));
							return (
								<TableRow key={member.id}>
									<TableCell>
										<div className='flex items-center gap-3'>
											<Avatar className='size-8'>
												{member.image && <AvatarImage alt='' src={member.image} />}
												<AvatarFallback>{(member.name || member.email).slice(0, 1).toUpperCase()}</AvatarFallback>
											</Avatar>
											<div className='min-w-0'>
												<p className='truncate font-medium'>
													{member.name || member.email}
													{isSelf && <span className='ml-2 text-xs font-normal text-muted-foreground'>{t('members.you')}</span>}
												</p>
												{member.name && <p className='truncate text-xs text-muted-foreground'>{member.email}</p>}
											</div>
										</div>
									</TableCell>
									<TableCell>
										<Badge className='capitalize' variant='secondary'>
											{roleLabel(roles)}
										</Badge>
									</TableCell>
									<TableCell className='text-muted-foreground'>{dates.format(member.createdAt)}</TableCell>
									<TableCell>
										{manageable && (
											<MemberRowActions
												canAssignOwner={isOwner}
												memberId={member.id}
												memberName={member.name || member.email}
												role={roles[0] ?? 'viewer'}
												workspaceId={workspace.id}
											/>
										)}
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			)}
			{canInvite && (
				<section className='flex flex-col gap-2 pt-4'>
					<h2 className='font-heading text-base font-medium'>{t('members.invitations.title')}</h2>
					{invitations && !invitations.ok ? (
						<p className='text-sm text-destructive'>{t('members.invitations.loadFailed')}</p>
					) : pending.length === 0 ? (
						<p className='text-sm text-muted-foreground'>{t('members.invitations.none')}</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t('members.invitations.columns.email')}</TableHead>
									<TableHead>{t('members.columns.role')}</TableHead>
									<TableHead>{t('members.invitations.columns.expires')}</TableHead>
									<TableHead className='w-12'>
										<span className='sr-only'>{t('members.actions')}</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{pending.map(invitation => {
									const roles = parseRoles(invitation.role ?? '');
									return (
										<TableRow key={invitation.id}>
											<TableCell className='font-medium'>{invitation.email}</TableCell>
											<TableCell>
												<Badge className='capitalize' variant='outline'>
													{roleLabel(roles)}
												</Badge>
											</TableCell>
											<TableCell className='text-muted-foreground'>{dates.format(invitation.expiresAt)}</TableCell>
											<TableCell>
												<CancelInvitationButton email={invitation.email} invitationId={invitation.id} workspaceId={workspace.id} />
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					)}
				</section>
			)}
		</div>
	);
}
