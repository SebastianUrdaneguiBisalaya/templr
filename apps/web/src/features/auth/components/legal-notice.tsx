'use client';

import { Trans } from '@templr/i18n/react';
import type { LegalUrls } from '@/features/legal/urls';

const LINK_CLASS = 'text-foreground underline underline-offset-4';

interface LegalNoticeProps {
	/** Sign-in says "By continuing", since an email code or Google may create the account; sign-up says "By creating an account". */
	readonly page: 'signIn' | 'signUp';
	/** Where the terms and the privacy policy live. */
	readonly urls: LegalUrls;
}

/** Tells the user that signing in or creating an account accepts the terms and the privacy policy. */
export function LegalNotice({ page, urls }: LegalNoticeProps) {
	return (
		<p className='text-center text-xs text-muted-foreground'>
			<Trans
				components={{
					privacy: <a className={LINK_CLASS} href={urls.privacy} rel='noopener noreferrer' target='_blank' />,
					terms: <a className={LINK_CLASS} href={urls.terms} rel='noopener noreferrer' target='_blank' />,
				}}
				i18nKey={page === 'signIn' ? 'auth.signIn.legal' : 'auth.signUp.legal'}
			/>
		</p>
	);
}
