'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Input } from '@templr/ui/components/input';
import { toast } from '@templr/ui/components/toast';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';

/** The fields of the form, in the order they are sent. */
const FIELDS = ['name', 'email', 'website'] as const;

/** The name and email of who wants to hear about Templr Cloud. */
export function WaitlistForm() {
	const { t } = useTranslation();
	const locale = useLocale();
	const [pending, setPending] = useState(false);

	async function join(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const data = new FormData(form);
		const body = Object.fromEntries(FIELDS.map(field => [field, String(data.get(field) ?? '')]));
		setPending(true);
		const response = await fetch('/api/waitlist', {
			body: JSON.stringify({ ...body, locale }),
			headers: { 'Content-Type': 'application/json' },
			method: 'POST',
		}).catch(() => null);
		setPending(false);

		if (response?.ok) {
			form.reset();
			toast.add({ title: t('landing.waitlist.joined'), type: 'success' });
			return;
		}
		const error = response?.status === 429 ? 'rateLimited' : response?.status === 400 ? 'invalid' : 'failed';
		toast.add({ title: t(`landing.waitlist.errors.${error}`), type: 'error' });
	}

	const field = 'h-10 rounded-full border-ink/15 bg-white px-4 text-neutral-900 focus-visible:border-ink/50 focus-visible:ring-0 dark:bg-white';

	return (
		<form className='flex flex-col gap-3' onSubmit={join}>
			<Input aria-label={t('landing.waitlist.name')} autoComplete='name' className={field} maxLength={100} name='name' placeholder={t('landing.waitlist.name')} />
			<Input aria-label={t('landing.waitlist.email')} autoComplete='email' className={field} maxLength={254} name='email' placeholder={t('landing.waitlist.email')} required type='email' />
			{/* Honeypot: people do not see it, bots fill it in. */}
			<input aria-hidden='true' autoComplete='off' className='absolute -left-[9999px]' name='website' tabIndex={-1} type='text' />
			<Button className='h-10 rounded-full bg-ink text-white hover:bg-ink-soft' data-track='waitlist_join' disabled={pending} type='submit'>
				{pending ? t('landing.waitlist.sending') : t('landing.waitlist.submit')}
			</Button>
			<p className='text-[12.5px] text-ink-soft'>
				{t('landing.waitlist.consent')}{' '}
				<Link className='underline underline-offset-4' href={`/${locale}/privacy-policy`}>
					{t('landing.footer.privacy')}
				</Link>
				.
			</p>
		</form>
	);
}
