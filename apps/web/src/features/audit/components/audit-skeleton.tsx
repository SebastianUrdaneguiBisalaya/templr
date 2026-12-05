import { PageHeading } from '@/features/dashboard/components/page-heading';
import { TableSkeleton } from '@/features/dashboard/components/table-skeleton';
import { getT } from '@/lib/i18n';

/** The audit page while it loads. */
export async function AuditSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading description={t('audit.description')} title={t('audit.title')} />
			<TableSkeleton actions={false} columns={[t('audit.columns.date'), t('audit.columns.actor'), t('audit.columns.action'), t('audit.columns.details')]} rows={8} />
		</div>
	);
}
