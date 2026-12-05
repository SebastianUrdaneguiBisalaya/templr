import { PageHeading } from '@/features/dashboard/components/page-heading';
import { PageSectionSkeleton } from '@/features/dashboard/components/page-section';
import { getT } from '@/lib/i18n';

/**
 * The settings page while it loads, laid out like the loaded page. The
 * sections depend on the user's role, so they are all placeholders.
 */
export async function SettingsSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='pb-8'>
					<PageHeading description={t('settings.description')} title={t('settings.title')} />
				</div>
				<PageSectionSkeleton rows={3} />
				<PageSectionSkeleton rows={2} />
				<PageSectionSkeleton rows={2} />
			</div>
		</div>
	);
}
