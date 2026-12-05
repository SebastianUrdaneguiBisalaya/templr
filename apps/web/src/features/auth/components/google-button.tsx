'use client';

import { Google } from '@ridemountainpig/svgl-react';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { AFTER_SIGN_IN_PATH, AUTH_PATHS, nextFromLocation, oauthQueryFromLocation, withNext } from '../paths';

/**
 * Signs in with Google; the account is created on first use. Failures come
 * back to the sign-in page with an `error` param (see `OAuthErrorToast`).
 * When an MCP client sent the user here, the auth client sends the signed
 * OAuth query along and the Google callback resumes the client's authorization.
 */
export function GoogleButton() {
	const { t } = useTranslation();
	const [pending, setPending] = useState(false);

	async function signIn() {
		setPending(true);
		const next = nextFromLocation();
		const { error } = await authClient.signIn.social({
			callbackURL: next ?? AFTER_SIGN_IN_PATH,
			errorCallbackURL: withNext(AUTH_PATHS.signIn, next, oauthQueryFromLocation()),
			provider: 'google',
		});
		// On success the browser leaves the page, so only an error resets the button.
		if (error) {
			setPending(false);
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
		}
	}

	return (
		<Button className='w-full' disabled={pending} onClick={signIn} type='button' variant='outline'>
			{pending ? <Spinner data-icon='inline-start' /> : <Google aria-hidden='true' />}
			{t('auth.google')}
		</Button>
	);
}
