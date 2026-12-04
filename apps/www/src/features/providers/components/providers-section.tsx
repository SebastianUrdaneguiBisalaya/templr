import { Container } from '@/components/container';
import { getT } from '@/lib/i18n';

/** Providers an exported email can be sent with. Brand names, so they are not translated. */
const PROVIDERS = ['Resend', 'Amazon SES', 'Postmark', 'SendGrid', 'Mailgun'] as const;

/** The strip below the hero with the providers the rendered emails can be sent with, as text. */
export async function ProvidersSection() {
	const t = await getT();

	return (
		<section className='py-16 text-center'>
			<Container>
				<h2 className='text-sm text-muted'>{t('landing.providers.title')}</h2>
				<ul className='mt-6 flex flex-wrap items-center justify-center gap-x-12 gap-y-4 text-xl font-medium tracking-[-0.02em] text-muted'>
					{[...PROVIDERS, t('landing.providers.anySmtp')].map(provider => (
						<li key={provider}>{provider}</li>
					))}
				</ul>
			</Container>
		</section>
	);
}
