import { Container } from '@/components/container';
import { getT } from '@/lib/i18n';
import { EditorMockup } from './editor-mockup';

/** The editor mockup on a purple, rounded stage with a square grid behind it. */
export async function MockupStage() {
	const t = await getT();

	return (
		<Container className='mt-16'>
			<div className='relative overflow-hidden rounded-3xl bg-lilac px-4 pt-4 md:px-14 md:pt-14'>
				<div
					aria-hidden
					className='absolute inset-0 bg-[linear-gradient(rgb(17_17_16/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(17_17_16/0.06)_1px,transparent_1px)] bg-size-[48px_48px] mask-[linear-gradient(to_bottom,#000,transparent_70%)]'
				/>
				<div aria-label={t('landing.hero.mockup.label')} className='@container relative' role='img'>
					<div className='relative aspect-[1320/780] overflow-hidden rounded-t-2xl shadow-[0_0_0_1px_var(--color-ink),0_40px_80px_-40px_rgb(30_20_80/0.35)]'>
						{/* `inert`: it is a picture of the app, not something to use. `tan(atan2())` turns the container width into the scale. */}
						<div className='app-ui absolute top-0 left-0 h-[780px] w-[1320px] origin-top-left scale-[tan(atan2(100cqw,1320px))] text-left select-none' inert>
							<EditorMockup />
						</div>
					</div>
				</div>
			</div>
		</Container>
	);
}
