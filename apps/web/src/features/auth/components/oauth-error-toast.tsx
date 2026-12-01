'use client';

import { useTranslation } from '@templr/i18n/react';
import { toast } from '@templr/ui/components/toast';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { oauthErrorMessage } from '../errors';
import { readErrorParam } from '../schemas';

/**
 * Shows why Google sign-in failed (the `error` Better Auth adds to the URL),
 * once, and removes it from the URL. It reads the search params, so render it
 * inside `<Suspense>`.
 */
export function OAuthErrorToast() {
	const { t } = useTranslation();
	const router = useRouter();
	const pathname = usePathname();
	const error = readErrorParam(useSearchParams().get('error') ?? undefined);

	useEffect(() => {
		if (!error) return;
		toast.add({ title: oauthErrorMessage(error, t), type: 'error' });
		router.replace(pathname);
	}, [error, pathname, router, t]);

	return null;
}
