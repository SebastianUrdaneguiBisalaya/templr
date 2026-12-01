'use client';

import { useTranslation } from '@templr/i18n/react';
import { toast } from '@templr/ui/components/toast';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { oauthErrorMessage } from '../errors';

interface OAuthErrorToastProps {
	/** The `error` Better Auth added to the URL after a failed Google sign-in. */
	readonly error: string;
}

/** Shows why Google sign-in failed, once, and removes the error from the URL. */
export function OAuthErrorToast({ error }: OAuthErrorToastProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const pathname = usePathname();

	useEffect(() => {
		toast.add({ title: oauthErrorMessage(error, t), type: 'error' });
		router.replace(pathname);
	}, [error, pathname, router, t]);

	return null;
}
