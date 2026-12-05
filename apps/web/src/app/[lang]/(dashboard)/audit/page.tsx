import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuditContent } from '@/features/audit/components/audit-content';
import { AuditSkeleton } from '@/features/audit/components/audit-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('audit.title') };
}

/** `/audit`: the audit log of the active workspace. */
export default function AuditPage({ searchParams }: PageProps<'/[lang]/audit'>) {
	return (
		<Suspense fallback={<AuditSkeleton />}>
			<WorkspaceGate>
				<AuditContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
