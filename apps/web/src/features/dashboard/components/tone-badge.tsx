import { Badge } from '@templr/ui/components/badge';
import { cn } from '@templr/ui/lib/utils';
import type { ReactNode } from 'react';

/** The colors of a value from a fixed set (a role, a status, a scope...). */
export type BadgeTone = 'blue' | 'gray' | 'green' | 'amber' | 'red' | 'violet';

/** Pastel background, a darker border of the same color and readable text, in light and dark mode. */
const TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
	amber: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
	blue: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
	gray: 'border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-300',
	green: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
	red: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
	violet: 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
};

interface ToneBadgeProps {
	readonly children: ReactNode;
	readonly className?: string;
	readonly tone: BadgeTone;
}

/** A table value from a fixed set, as a pastel badge of its tone (the `Badge` of `packages/ui`). */
export function ToneBadge({ children, className, tone }: ToneBadgeProps) {
	return (
		<Badge className={cn(TONE_CLASSES[tone], className)} variant='outline'>
			{children}
		</Badge>
	);
}
