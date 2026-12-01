'use client';

import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Switch } from '@templr/ui/components/switch';
import { useMemo } from 'react';
import { type Control, Controller, useWatch } from 'react-hook-form';
import { RATE_LIMIT_WINDOWS, type RateLimitValues } from '../schemas';

/** The values a form without a limit starts from: 1,000 requests per minute. */
const SUGGESTED_LIMIT = { maxRequests: '1000', windowSeconds: '60' } as const;

/**
 * The form values of a rate limit; a disabled limit starts from the suggested one.
 *
 * @param rateLimit - The saved rate limit.
 */
export function toRateLimitValues(rateLimit: RateLimit): RateLimitValues {
	return rateLimit.enabled ? { enabled: true, maxRequests: String(rateLimit.maxRequests), windowSeconds: String(rateLimit.windowSeconds) } : { enabled: false, ...SUGGESTED_LIMIT };
}

interface RateLimitFieldsProps {
	readonly control: Control<RateLimitValues>;
	/** Prefix of the input ids, unique on the page. */
	readonly idPrefix: string;
	/** The saved rate limit; a window outside the presets stays selectable. */
	readonly rateLimit: RateLimit;
}

/** The fields of a rate limit form: the switch, the number of requests and the window. */
export function RateLimitFields({ control, idPrefix, rateLimit }: RateLimitFieldsProps) {
	const { t } = useTranslation();
	const enabled = useWatch({ control, name: 'enabled' });
	const windows = useMemo(() => {
		const presets = RATE_LIMIT_WINDOWS.map(window => ({ label: t(`apiKeys.rateLimit.window.${window.unit}`), value: String(window.seconds) }));
		// A window set outside these presets (e.g. through the API) stays selectable.
		const current = rateLimit.enabled && !RATE_LIMIT_WINDOWS.some(window => window.seconds === rateLimit.windowSeconds) ? rateLimit.windowSeconds : null;
		return current === null ? presets : [...presets, { label: t('apiKeys.rateLimit.window.seconds', { count: current }), value: String(current) }];
	}, [rateLimit, t]);

	return (
		<>
			<Controller
				control={control}
				name='enabled'
				render={({ field }) => (
					<Field orientation='horizontal'>
						<FieldContent>
							<FieldLabel htmlFor={`${idPrefix}-enabled`}>{t('apiKeys.rateLimit.enabled')}</FieldLabel>
							<FieldDescription>{t('apiKeys.rateLimit.enabledDescription')}</FieldDescription>
						</FieldContent>
						<Switch checked={field.value} id={`${idPrefix}-enabled`} onCheckedChange={field.onChange} />
					</Field>
				)}
			/>
			{enabled && (
				<div className='grid grid-cols-2 gap-4'>
					<Controller
						control={control}
						name='maxRequests'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={`${idPrefix}-max`}>{t('apiKeys.rateLimit.maxRequests')}</FieldLabel>
								<Input {...field} aria-invalid={fieldState.invalid} id={`${idPrefix}-max`} inputMode='numeric' min={1} type='number' />
								{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
							</Field>
						)}
					/>
					<Controller
						control={control}
						name='windowSeconds'
						render={({ field }) => (
							<Field>
								<FieldLabel htmlFor={`${idPrefix}-window`}>{t('apiKeys.rateLimit.windowLabel')}</FieldLabel>
								<Select items={windows} onValueChange={value => value && field.onChange(value)} value={field.value}>
									<SelectTrigger className='w-full' id={`${idPrefix}-window`}>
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
		</>
	);
}
