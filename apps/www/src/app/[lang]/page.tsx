import { Footer } from '@/features/footer/components/footer';
import { Navbar } from '@/features/navbar/components/navbar';
import { PricingSection } from '@/features/pricing/components/pricing-section';
import { SecuritySection } from '@/features/security/components/security-section';

/**
 * The landing page of Templr. Only the navbar, the pricing and the footer for now: the sections will be added later.
 *
 * The landing page is always light, whatever the user's color scheme: it
 * paints its own paper background and uses only the light landing colors, so
 * neither the system preference nor the docs theme (the `dark` class next-themes
 * leaves on `<html>` after visiting the docs) changes it.
 */
export default function LandingPage() {
	return (
		<div className='flex flex-1 flex-col bg-paper text-ink scheme-light'>
			<Navbar />
			<main className='flex-1'>
				<SecuritySection />
				<PricingSection />
			</main>
			<Footer />
		</div>
	);
}
