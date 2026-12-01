import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MembersContent } from '@/features/members/components/members-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('members.title') };
}

/** `/members`: the members and pending invitations of the active workspace. */
export default function MembersPage() {
	return (
		<Suspense>
			<MembersContent />
		</Suspense>
	);
}
