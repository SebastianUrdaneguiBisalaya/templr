import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BillingSkeleton } from '@/features/billing/components/billing-skeleton';
import { CheckoutContent } from '@/features/billing/components/checkout-content';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { billingEnabled } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('billing.checkout.title') };
}

/**
 * `/billing`: the checkout, a full page outside the dashboard. 404 when
 * billing is not configured. Reachable without access and without a
 * workspace: it is where the dashboard sends a user who has not paid.
 */
export default function BillingPage() {
	if (!billingEnabled) notFound();
	return (
		<Suspense fallback={<BillingSkeleton />}>
			<WorkspaceGate checkout>
				<CheckoutContent />
			</WorkspaceGate>
		</Suspense>
	);
}
