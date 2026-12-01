'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { toast } from '@templr/ui/components/toast';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { AFTER_SIGN_IN_PATH } from '../paths';

/** Signs in with Google; the account is created on first use. */
export function GoogleButton() {
	const { t } = useTranslation();
	const [pending, setPending] = useState(false);

	async function signIn() {
		setPending(true);
		const { error } = await authClient.signIn.social({ callbackURL: AFTER_SIGN_IN_PATH, provider: 'google' });
		// On success the browser leaves the page, so only an error resets the button.
		if (error) {
			setPending(false);
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
		}
	}

	return (
		<Button className='w-full' disabled={pending} onClick={signIn} type='button' variant='outline'>
			{t('auth.google')}
		</Button>
	);
}
