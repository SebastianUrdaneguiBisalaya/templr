'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Switch } from '@templr/ui/components/switch';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { setApiKeyRateLimitAction } from '@/lib/api-keys/actions';
import { RATE_LIMIT_WINDOWS, type RateLimitValues, rateLimitFormSchema, toRateLimit } from '../schemas';

/** The values a key without a limit starts from: 1,000 requests per minute. */
const SUGGESTED_LIMIT = { maxRequests: '1000', windowSeconds: '60' } as const;

interface RateLimitDialogProps {
	readonly keyId: string;
	readonly keyName: string;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	/** The key's current rate limit. */
	readonly rateLimit: RateLimit;
	readonly workspaceId: string;
}

function toValues(rateLimit: RateLimit): RateLimitValues {
	return rateLimit.enabled ? { enabled: true, maxRequests: String(rateLimit.maxRequests), windowSeconds: String(rateLimit.windowSeconds) } : { enabled: false, ...SUGGESTED_LIMIT };
}

/** Sets a key's rate limit: off, or at most a number of requests per second, minute, hour or day. */
export function RateLimitDialog({ keyId, keyName, onOpenChange, open, rateLimit, workspaceId }: RateLimitDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => rateLimitFormSchema(t), [t]);
	const form = useForm<RateLimitValues>({ resolver: zodResolver(schema), values: toValues(rateLimit) });
	const enabled = form.watch('enabled');
	const windows = useMemo(() => {
		const presets = RATE_LIMIT_WINDOWS.map(window => ({ label: t(`apiKeys.rateLimit.window.${window.unit}`), value: String(window.seconds) }));
		// A window set outside these presets (e.g. through the API) stays selectable.
		const current = rateLimit.enabled && !RATE_LIMIT_WINDOWS.some(window => window.seconds === rateLimit.windowSeconds) ? rateLimit.windowSeconds : null;
		return current === null ? presets : [...presets, { label: t('apiKeys.rateLimit.window.seconds', { count: current }), value: String(current) }];
	}, [rateLimit, t]);

	async function onSubmit(values: RateLimitValues) {
		const saved = await setApiKeyRateLimitAction(workspaceId, keyId, toRateLimit(values));
		if (!saved.ok) {
			toast.add({ title: t('apiKeys.rateLimit.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('apiKeys.rateLimit.done', { name: keyName }), type: 'success' });
		onOpenChange(false);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t('apiKeys.rateLimit.title', { name: keyName })}</DialogTitle>
					<DialogDescription>{t('apiKeys.rateLimit.description')}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<Controller
							control={form.control}
							name='enabled'
							render={({ field }) => (
								<Field orientation='horizontal'>
									<FieldContent>
										<FieldLabel htmlFor='rate-limit-enabled'>{t('apiKeys.rateLimit.enabled')}</FieldLabel>
										<FieldDescription>{t('apiKeys.rateLimit.enabledDescription')}</FieldDescription>
									</FieldContent>
									<Switch checked={field.value} id='rate-limit-enabled' onCheckedChange={field.onChange} />
								</Field>
							)}
						/>
						{enabled && (
							<div className='grid grid-cols-2 gap-4'>
								<Controller
									control={form.control}
									name='maxRequests'
									render={({ field, fieldState }) => (
										<Field data-invalid={fieldState.invalid}>
											<FieldLabel htmlFor='rate-limit-max'>{t('apiKeys.rateLimit.maxRequests')}</FieldLabel>
											<Input {...field} aria-invalid={fieldState.invalid} id='rate-limit-max' inputMode='numeric' min={1} type='number' />
											{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
										</Field>
									)}
								/>
								<Controller
									control={form.control}
									name='windowSeconds'
									render={({ field }) => (
										<Field>
											<FieldLabel htmlFor='rate-limit-window'>{t('apiKeys.rateLimit.windowLabel')}</FieldLabel>
											<Select items={windows} onValueChange={value => value && field.onChange(value)} value={field.value}>
												<SelectTrigger className='w-full' id='rate-limit-window'>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													{windows.map(window => (
														<SelectItem key={window.value} value={window.value}>
															{window.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</Field>
									)}
								/>
							</div>
						)}
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{t('apiKeys.rateLimit.save')}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
