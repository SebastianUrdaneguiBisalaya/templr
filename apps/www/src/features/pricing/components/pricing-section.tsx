import { Container } from '@/components/container';
import { Pricing } from './pricing';

/** The pricing section of the landing page, the `#pricing` anchor of the navbar. */
export function PricingSection() {
	return (
		<section id='pricing' className='scroll-mt-16 pt-32'>
			<Container>
				<Pricing />
			</Container>
		</section>
	);
}
