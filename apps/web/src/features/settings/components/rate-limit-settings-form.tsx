'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { RateLimitFields, toRateLimitValues } from '@/features/api-keys/components/rate-limit-fields';
import { type RateLimitValues, rateLimitFormSchema, toRateLimit } from '@/features/api-keys/schemas';
import { setWorkspaceRateLimitAction } from '@/lib/api-keys/actions';

interface RateLimitSettingsFormProps {
	/** The workspace's current default rate limit. */
	readonly rateLimit: RateLimit;
	readonly workspaceId: string;
}

/** Sets the default rate limit of the workspace's new API keys. Owners and admins. */
export function RateLimitSettingsForm({ rateLimit, workspaceId }: RateLimitSettingsFormProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => rateLimitFormSchema(t), [t]);
	const form = useForm<RateLimitValues>({ resolver: zodResolver(schema), values: toRateLimitValues(rateLimit) });

	async function onSubmit(values: RateLimitValues) {
		const saved = await setWorkspaceRateLimitAction(workspaceId, toRateLimit(values));
		if (!saved.ok) {
			toast.add({ title: saved.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('settings.api.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('settings.api.saved'), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<RateLimitFields control={form.control} idPrefix='workspace-rate-limit' rateLimit={rateLimit} />
				<div>
					<Button disabled={form.formState.isSubmitting || !form.formState.isDirty} type='submit'>
						{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
						{t('settings.save')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	);
}
