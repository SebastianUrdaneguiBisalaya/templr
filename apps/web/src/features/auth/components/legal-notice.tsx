'use client';

import { Trans } from '@templr/i18n/react';
import Link from 'next/link';
import { LEGAL_PATHS } from '@/features/legal/paths';

const LINK_CLASS = 'text-foreground underline underline-offset-4';

/** Tells the user that creating an account accepts the terms and the privacy policy. */
export function LegalNotice() {
	return (
		<p className='text-center text-xs text-muted-foreground'>
			<Trans components={{ privacy: <Link className={LINK_CLASS} href={LEGAL_PATHS.privacy} />, terms: <Link className={LINK_CLASS} href={LEGAL_PATHS.terms} /> }} i18nKey='auth.signUp.legal' />
		</p>
	);
}
