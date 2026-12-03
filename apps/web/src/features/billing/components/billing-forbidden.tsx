import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { LockIcon } from 'lucide-react';
import { getT } from '@/lib/i18n';

/** Shown to users who own no workspace: only workspace owners use billing. */
export async function BillingForbidden() {
	const t = await getT();
	return (
		<Empty className='flex-1'>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<LockIcon />
				</EmptyMedia>
				<EmptyTitle>{t('billing.forbidden.title')}</EmptyTitle>
				<EmptyDescription>{t('billing.forbidden.description')}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}
