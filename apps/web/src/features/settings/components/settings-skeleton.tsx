import { Card, CardContent, CardHeader } from '@templr/ui/components/card';
import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { getT } from '@/lib/i18n';

/** How many setting sections the page shows while it loads. */
const SECTIONS = 3;

/**
 * The settings page while it loads. The sections depend on the user's role,
 * so they are all placeholders.
 */
export async function SettingsSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-6 p-4'>
			<PageHeading description={t('settings.description')} title={t('settings.title')} />
			{Array.from({ length: SECTIONS }, (_, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
				<Card key={index}>
					<CardHeader>
						<Skeleton className='h-5 w-32' />
						<Skeleton className='h-4 w-64' />
					</CardHeader>
					<CardContent className='flex flex-col gap-3'>
						<Skeleton className='h-4 w-20' />
						<Skeleton className='h-9 w-full max-w-sm' />
					</CardContent>
				</Card>
			))}
		</div>
	);
}
