import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { MembersContent } from '@/features/members/components/members-content';
import { MembersSkeleton } from '@/features/members/components/members-skeleton';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('members.title') };
}

/** `/members`: the members and pending invitations of the active workspace. */
export default function MembersPage({ searchParams }: PageProps<'/[lang]/members'>) {
	return (
		<Suspense fallback={<MembersSkeleton />}>
			<WorkspaceGate>
				<MembersContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
