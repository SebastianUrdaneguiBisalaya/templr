import { Button } from '@templr/ui/components/button';
import Link from 'next/link';
import { AuthSection } from '@/features/auth/components/auth-section';
import { BackToSignIn } from '@/features/auth/components/back-to-sign-in';
import { AUTH_PATHS, withNext } from '@/features/auth/paths';
import { getT } from '@/lib/i18n';
import { getSession } from '@/lib/session';
import { workspacesForRequest } from '@/lib/workspaces/server';
import { invitationPath } from '../paths';
import { AcceptInvitationButton } from './accept-invitation-button';
import { SwitchAccountButton } from './switch-account-button';

interface InvitationContentProps {
	/** The route params: the invitation id. */
	readonly params: Promise<{ readonly id: string }>;
}

/**
 * The accept invitation page body. Without a session it asks to sign in or
 * sign up and come back; with one it shows the invitation, or why it cannot
 * be accepted. It reads the request, so the page renders it inside `<Suspense>`.
 */
export async function InvitationContent({ params }: InvitationContentProps) {
	const t = await getT();
	const { id } = await params;
	const here = invitationPath(id);
	const session = await getSession();

	if (!session.ok) {
		return (
			<AuthSection description={t('invitation.signedOut.description')} title={t('invitation.signedOut.title')}>
				<div className='flex flex-col gap-3'>
					<Button className='w-full' render={<Link href={withNext(AUTH_PATHS.signIn, here)} />}>
						{t('invitation.signedOut.signIn')}
					</Button>
					<Button className='w-full' render={<Link href={withNext(AUTH_PATHS.signUp, here)} />} variant='outline'>
						{t('invitation.signedOut.signUp')}
					</Button>
				</div>
			</AuthSection>
		);
	}

	const invitation = await workspacesForRequest.getInvitation(id);
	if (!invitation.ok) {
		if (invitation.error.code === 'forbidden') {
			return (
				<AuthSection
					description={t('invitation.otherEmail.description', { email: session.data.user.email })}
					footer={<BackToSignIn label={t('auth.backToSignIn')} />}
					title={t('invitation.otherEmail.title')}
				>
					<SwitchAccountButton />
				</AuthSection>
			);
		}
		const title = invitation.error.code === 'not_found' ? t('invitation.invalid.title') : t('invitation.failed.title');
		const description = invitation.error.code === 'not_found' ? t('invitation.invalid.description') : t('invitation.failed.description');
		return <AuthSection description={description} title={title} />;
	}

	const { inviterEmail, roles, workspaceName } = invitation.data;
	const role = roles[0];
	return (
		<AuthSection description={t('invitation.description', { inviter: inviterEmail, role: role ? t(`roles.${role}`) : '' })} title={t('invitation.title', { workspace: workspaceName })}>
			<AcceptInvitationButton invitationId={id} workspaceName={workspaceName} />
		</AuthSection>
	);
}
