'use client';

import { LOCALES, type Locale, serializeLocaleCookie } from '@templr/i18n';
import { Fragment } from 'react';

interface LanguageSwitchProps {
	/** The language the landing page is shown in, highlighted. */
	readonly current: Locale;
	/** The accessible name of the switch. */
	readonly label: string;
}

/**
 * The `EN / ES` switch of the footer. A language saves the locale in the
 * cookie the proxy reads and loads the landing page again, now in it.
 */
export function LanguageSwitch({ current, label }: LanguageSwitchProps) {
	function change(locale: Locale) {
		if (locale === current) return;
		document.cookie = serializeLocaleCookie(locale);
		window.location.assign('/');
	}

	return (
		<fieldset aria-label={label} className='inline-flex items-center gap-1.5'>
			{LOCALES.map((locale, index) => (
				<Fragment key={locale}>
					{index > 0 && <span aria-hidden='true'>/</span>}
					<button
						type='button'
						lang={locale}
						aria-pressed={locale === current}
						onClick={() => change(locale)}
						className='cursor-pointer uppercase transition-colors duration-200 hover:text-ink aria-pressed:font-medium aria-pressed:text-ink'
					>
						{locale}
					</button>
				</Fragment>
			))}
		</fieldset>
	);
}
