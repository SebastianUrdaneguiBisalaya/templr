import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ApiKeysContent } from '@/features/api-keys/components/api-keys-content';
import { ApiKeysSkeleton } from '@/features/api-keys/components/api-keys-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('apiKeys.title') };
}

/** `/api-keys`: the API keys of the active workspace. */
export default function ApiKeysPage({ searchParams }: PageProps<'/[lang]/api-keys'>) {
	return (
		<Suspense fallback={<ApiKeysSkeleton />}>
			<WorkspaceGate>
				<ApiKeysContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
