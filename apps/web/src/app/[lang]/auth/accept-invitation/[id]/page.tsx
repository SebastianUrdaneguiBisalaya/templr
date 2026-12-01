import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InvitationContent } from '@/features/invitations/components/invitation-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('invitation.metaTitle') };
}

/** `/auth/accept-invitation/:id`: the link of the invitation email. */
export default function AcceptInvitationPage({ params }: PageProps<'/[lang]/auth/accept-invitation/[id]'>) {
	return (
		<Suspense>
			<InvitationContent params={params} />
		</Suspense>
	);
}
