import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { getT } from '@/lib/i18n';

/** How many placeholder images the gallery shows while it loads. */
const PLACEHOLDERS = 10;

/** The assets page while it loads: its heading and a gallery of placeholders. */
export async function AssetsSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading action={<Skeleton className='h-9 w-36' />} description={t('assets.description')} title={t('assets.title')} />
			<ul className='grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'>
				{Array.from({ length: PLACEHOLDERS }, (_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
					<li className='overflow-hidden rounded-lg border' key={index}>
						<Skeleton className='aspect-square rounded-none' />
						<div className='border-t px-3 py-2'>
							<Skeleton className='h-4 w-24' />
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
