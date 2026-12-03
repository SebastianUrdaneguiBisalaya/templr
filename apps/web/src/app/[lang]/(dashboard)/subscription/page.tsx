import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { SubscriptionContent } from '@/features/billing/components/subscription-content';
import { SubscriptionSkeleton } from '@/features/billing/components/subscription-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { billingEnabled } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('billing.title') };
}

/** `/subscription`: the Billing page of the dashboard, with the subscription and the payment history. 404 when billing is not configured. */
export default function SubscriptionPage() {
	if (!billingEnabled) notFound();
	return (
		<Suspense fallback={<SubscriptionSkeleton />}>
			<WorkspaceGate>
				<SubscriptionContent />
			</WorkspaceGate>
		</Suspense>
	);
}
