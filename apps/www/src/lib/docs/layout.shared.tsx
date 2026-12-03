import type { Locale } from '@templr/i18n';
import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import Image from 'next/image';

/** The Templr repository, linked from the docs header. */
const GITHUB_URL = 'https://github.com/SebastianUrdaneguiBisalaya/templr';

/**
 * The options shared by the docs layouts: the Templr logo and name in the
 * navigation, linking to the docs home of the locale, and the GitHub repository.
 *
 * @param locale - The locale of the docs.
 */
export function baseOptions(locale: Locale): BaseLayoutProps {
	return {
		githubUrl: GITHUB_URL,
		nav: {
			title: (
				<>
					{/* `public/logo.png` is white on a transparent background, so it is inverted in the light theme. */}
					<Image alt='' className='size-5 invert dark:invert-0' height={20} src='/logo.png' width={20} />
					<span className='font-mono text-lg font-medium tracking-tight'>Templr</span>
				</>
			),
			url: `/${locale}/docs`,
		},
	};
}
