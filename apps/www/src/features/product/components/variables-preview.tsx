'use client';

import { useTranslation } from '@templr/i18n/react';
import { Badge } from '@templr/ui/components/badge';
import { Input } from '@templr/ui/components/input';
import { useEffect, useState } from 'react';

/** How long each state of the greeting stays, in milliseconds. */
const STEP_MS = 1800;

/** The variables panel of the editor, and the greeting as placeholder, with a value and with its fallback. */
export function VariablesPreview() {
	const { t } = useTranslation();
	const [step, setStep] = useState(0);
	const names = ['{{ firstName }}', 'John Doe', t('landing.product.variables.fallback')];

	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const timer = setInterval(() => setStep(current => current + 1), STEP_MS);
		return () => clearInterval(timer);
	}, []);

	return (
		<div className='flex h-full flex-col justify-between gap-3 p-3' inert>
			<p className='truncate text-lg font-medium'>
				{t('landing.product.variables.greeting')} {names[step % names.length]},
			</p>
			<div className='flex items-center justify-between gap-2 border-t pt-3'>
				<span className='font-mono text-xs'>{'{{ firstName }}'}</span>
				<Badge variant='secondary'>{t('templates.editor.variables.uses', { count: 2 })}</Badge>
			</div>
			<Input className='h-8 text-xs' placeholder={t('templates.editor.variables.fallbackPlaceholder')} readOnly value={t('landing.product.variables.fallback')} />
		</div>
	);
}
