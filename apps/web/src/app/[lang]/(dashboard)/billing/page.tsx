import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BillingContent } from '@/features/billing/components/billing-content';
import { BillingSkeleton } from '@/features/billing/components/billing-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { billingEnabled } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('billing.title') };
}

/** `/billing`: the signed-in user's subscription, checkout and payments. 404 when billing is not configured. */
export default function BillingPage() {
	if (!billingEnabled) notFound();
	return (
		<Suspense fallback={<BillingSkeleton />}>
			<WorkspaceGate>
				<BillingContent />
			</WorkspaceGate>
		</Suspense>
	);
}
