'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { setApiKeyRateLimitAction } from '@/lib/api-keys/actions';
import { type RateLimitValues, rateLimitFormSchema, toRateLimit } from '../schemas';
import { RateLimitFields, toRateLimitValues } from './rate-limit-fields';

interface RateLimitDialogProps {
	readonly keyId: string;
	readonly keyName: string;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	/** The key's current rate limit. */
	readonly rateLimit: RateLimit;
	readonly workspaceId: string;
}

/** Sets a key's rate limit: off, or at most a number of requests per second, minute, hour or day. */
export function RateLimitDialog({ keyId, keyName, onOpenChange, open, rateLimit, workspaceId }: RateLimitDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => rateLimitFormSchema(t), [t]);
	const form = useForm<RateLimitValues>({ resolver: zodResolver(schema), values: toRateLimitValues(rateLimit) });

	async function onSubmit(values: RateLimitValues) {
		const saved = await setApiKeyRateLimitAction(workspaceId, keyId, toRateLimit(values));
		if (!saved.ok) {
			toast.add({ title: saved.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('apiKeys.rateLimit.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('apiKeys.rateLimit.done', { name: keyName }), type: 'success' });
		onOpenChange(false);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className='max-h-[90svh] overflow-y-auto'>
				<DialogHeader>
					<DialogTitle>{t('apiKeys.rateLimit.title', { name: keyName })}</DialogTitle>
					<DialogDescription>{t('apiKeys.rateLimit.description')}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<RateLimitFields control={form.control} idPrefix='rate-limit' rateLimit={rateLimit} />
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
								{t('apiKeys.rateLimit.save')}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
