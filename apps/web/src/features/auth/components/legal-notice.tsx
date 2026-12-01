'use client';

import { Trans } from '@templr/i18n/react';
import Link from 'next/link';
import { LEGAL_PATHS } from '@/features/legal/paths';

const LINK_CLASS = 'text-foreground underline underline-offset-4';

interface LegalNoticeProps {
	/** Sign-in says "By continuing", since an email code or Google may create the account; sign-up says "By creating an account". */
	readonly page: 'signIn' | 'signUp';
}

/** Tells the user that signing in or creating an account accepts the terms and the privacy policy. */
export function LegalNotice({ page }: LegalNoticeProps) {
	return (
		<p className='text-center text-xs text-muted-foreground'>
			<Trans
				components={{ privacy: <Link className={LINK_CLASS} href={LEGAL_PATHS.privacy} />, terms: <Link className={LINK_CLASS} href={LEGAL_PATHS.terms} /> }}
				i18nKey={page === 'signIn' ? 'auth.signIn.legal' : 'auth.signUp.legal'}
			/>
		</p>
	);
}
