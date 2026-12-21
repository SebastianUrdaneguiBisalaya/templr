import { getLegalDocument, type LegalDocumentKind } from '@templr/i18n';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Footer } from '@/features/footer/components/footer';
import { Navbar } from '@/features/navbar/components/navbar';
import { getLocale, getT } from '@/lib/i18n';
import { LEGAL_PATHS } from '../paths';
import { LegalSection } from './legal-section';

/** The colors of each document: the header band and the key points. */
const TONES: Readonly<Record<LegalDocumentKind, { readonly header: string; readonly highlights: readonly string[] }>> = {
	terms: { header: 'bg-lilac', highlights: ['bg-butter', 'bg-mint', 'bg-sky', 'bg-peach'] },
	privacy: { header: 'bg-mint', highlights: ['bg-sky', 'bg-pink', 'bg-butter', 'bg-lilac'] },
};

const OTHER: Readonly<Record<LegalDocumentKind, LegalDocumentKind>> = { privacy: 'terms', terms: 'privacy' };

interface LegalPageProps {
	readonly kind: LegalDocumentKind;
}

/**
 * A legal document of the site (terms and conditions or privacy policy): a
 * pastel header, the key points in colored cards, and the full text next to a
 * table of contents. Always light, like the landing page.
 */
export async function LegalPage({ kind }: LegalPageProps) {
	const [locale, t] = await Promise.all([getLocale(), getT()]);
	const document = getLegalDocument(locale, kind);
	const other = getLegalDocument(locale, OTHER[kind]);
	const tone = TONES[kind];
	const updated = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(document.updated));

	return (
		<div className='flex flex-1 flex-col bg-paper text-ink scheme-light' data-landing>
			<Navbar />
			<main className='flex-1'>
				<Container className='pt-10'>
					<header className={`rounded-[28px] px-7 py-14 md:px-14 md:py-20 ${tone.header}`}>
						<p className='mb-5 font-mono text-[11px] tracking-[0.06em] text-ink/60 uppercase'>{t('landing.legal.eyebrow')}</p>
						<h1 className='max-w-[820px] text-[clamp(38px,5.6vw,72px)] leading-[1.02] font-medium tracking-[-0.04em]'>{document.title}</h1>
						<p className='mt-6 max-w-[580px] text-[17px] leading-relaxed text-ink-soft'>{document.description}</p>
						<div className='mt-9 flex flex-wrap items-center gap-3'>
							<span className='inline-flex h-8 items-center rounded-full bg-white/70 px-3.5 font-mono text-xs text-ink-soft'>{t('landing.legal.updated', { date: updated })}</span>
							<Link
								className='inline-flex h-8 items-center rounded-full bg-ink px-3.5 text-[13px] text-white transition-colors duration-200 hover:bg-ink-soft'
								href={LEGAL_PATHS[OTHER[kind]]}
							>
								{t('landing.legal.also')}: {other.title}
							</Link>
						</div>
					</header>
				</Container>

				<Container className='pt-14'>
					<h2 className='mb-5 font-mono text-[11px] tracking-[0.06em] text-muted uppercase'>{t('landing.legal.inShort')}</h2>
					<ul className='grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4'>
						{document.highlights.map((highlight, position) => (
							<li className={`rounded-[22px] p-6 ${tone.highlights[position % tone.highlights.length]}`} key={highlight.title}>
								<h3 className='mb-2.5 text-[17px] leading-snug font-medium tracking-[-0.01em]'>{highlight.title}</h3>
								<p className='text-sm leading-relaxed text-ink-soft'>{highlight.text}</p>
							</li>
						))}
					</ul>
					<p className='mt-4 text-[13px] text-muted'>{t('landing.legal.disclaimer')}</p>
				</Container>

				<Container className='grid gap-14 py-20 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-20'>
					<nav aria-label={t('landing.legal.contentsLabel')} className='hidden self-start lg:sticky lg:top-24 lg:block'>
						<p className='mb-4 font-mono text-[11px] tracking-[0.06em] text-muted uppercase'>{t('landing.legal.contents')}</p>
						<ol className='grid gap-0.5 border-l border-line'>
							{document.sections.map((section, position) => (
								<li key={section.id}>
									<a
										className='-ml-px flex gap-2.5 border-l border-transparent py-1.5 pl-4 text-[13.5px] leading-snug text-ink-soft transition-colors duration-200 hover:border-ink hover:text-ink'
										href={`#${section.id}`}
									>
										<span className='font-mono text-[11px] text-muted'>{String(position + 1).padStart(2, '0')}</span>
										{section.title}
									</a>
								</li>
							))}
						</ol>
					</nav>
					<article className='max-w-[720px]'>
						{document.sections.map((section, position) => (
							<LegalSection key={section.id} number={position + 1} section={section} />
						))}
					</article>
				</Container>
			</main>
			<Footer />
		</div>
	);
}
