'use client';

import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { RATE_LIMIT_WINDOWS } from '../schemas';

interface RateLimitLabelProps {
	readonly rateLimit: RateLimit;
}

/** A rate limit as text, e.g. "1,000 per minute" or "No limit". */
export function RateLimitLabel({ rateLimit }: RateLimitLabelProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	if (!rateLimit.enabled) return t('apiKeys.rateLimit.none');
	const count = new Intl.NumberFormat(locale).format(rateLimit.maxRequests);
	const preset = RATE_LIMIT_WINDOWS.find(window => window.seconds === rateLimit.windowSeconds);
	return preset === undefined ? t('apiKeys.rateLimit.perSeconds', { count, seconds: rateLimit.windowSeconds }) : t(`apiKeys.rateLimit.per.${preset.unit}`, { count });
}
