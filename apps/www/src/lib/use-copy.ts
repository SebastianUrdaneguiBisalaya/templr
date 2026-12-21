'use client';

import { useTranslation } from '@templr/i18n/react';
import { toast } from '@templr/ui/components/toast';

/**
 * Copies text to the clipboard and tells the person with a toast, so the
 * button that was clicked never changes.
 *
 * @returns The function that copies a text.
 */
export function useCopy(): (text: string) => void {
	const { t } = useTranslation();

	return text => {
		navigator.clipboard
			.writeText(text)
			.then(() => toast.add({ title: t('landing.copy.copied'), type: 'success' }))
			.catch(() => toast.add({ title: t('landing.copy.failed'), type: 'error' }));
	};
}
