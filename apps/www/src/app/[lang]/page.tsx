import { CookieConsent } from '@/features/cookie-consent/components/cookie-consent';
import { CtaSection } from '@/features/cta/components/cta-section';
import { DevelopersSection } from '@/features/developers/components/developers-section';
import { MockupStage } from '@/features/editor-mockup/components/mockup-stage';
import { EmailWallSection } from '@/features/email-wall/components/email-wall-section';
import { FaqSection } from '@/features/faq/components/faq-section';
import { Footer } from '@/features/footer/components/footer';
import { HeroSection } from '@/features/hero/components/hero-section';
import { HowItWorksSection } from '@/features/how-it-works/components/how-it-works-section';
import { McpSection } from '@/features/mcp/components/mcp-section';
import { Navbar } from '@/features/navbar/components/navbar';
import { PricingSection } from '@/features/pricing/components/pricing-section';
import { ProductSection } from '@/features/product/components/product-section';
import { ProvidersSection } from '@/features/providers/components/providers-section';
import { SecuritySection } from '@/features/security/components/security-section';
import { SelfHostingSection } from '@/features/self-hosting/components/self-hosting-section';
import { SmoothScroll } from '@/features/smooth-scroll/components/smooth-scroll';
import { TeamsSection } from '@/features/teams/components/teams-section';
import { WaitlistSection } from '@/features/waitlist/components/waitlist-section';
import { APP_URL } from '@/lib/site';

/**
 * The landing page of Templr. The remaining sections of the design will be added later.
 *
 * The landing page is always light, whatever the user's color scheme: it
 * paints its own paper background and uses only the light landing colors, so
 * neither the system preference nor the docs theme (the `dark` class next-themes
 * leaves on `<html>` after visiting the docs) changes it.
 */
export default function LandingPage() {
	return (
		<CookieConsent>
			<div className='flex flex-1 flex-col bg-paper text-ink scheme-light' data-landing>
				<Navbar fixed />
				<SmoothScroll>
					{/* The space of the fixed navbar. */}
					<div className='flex flex-col pt-[65px]'>
						<main className='flex-1'>
							<HeroSection />
							<MockupStage />
							<ProvidersSection />
							<HowItWorksSection />
							<ProductSection />
							<EmailWallSection />
							<TeamsSection />
							<DevelopersSection />
							<McpSection />
							<SecuritySection />
							<SelfHostingSection />
							<PricingSection />
							{!APP_URL && <WaitlistSection />}
							<FaqSection />
							<CtaSection />
						</main>
						<Footer />
					</div>
				</SmoothScroll>
			</div>
		</CookieConsent>
	);
}
