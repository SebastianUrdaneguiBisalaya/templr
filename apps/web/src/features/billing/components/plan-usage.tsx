import type { QuotaUsage, UsageOverview } from '@templr/billing';
import { Progress, ProgressLabel } from '@templr/ui/components/progress';
import { cn } from '@templr/ui/lib/utils';
import type { ReactNode } from 'react';
import { getLocale, getT } from '@/lib/i18n';
import { formatBytes } from '../format';

interface PlanUsageProps {
	readonly usage: UsageOverview;
}

interface UsageMeterProps {
	/** Formats a count or a size. */
	readonly format: (value: number) => string;
	readonly label: string;
	/** The text of a limited quota, with the usage and the limit already formatted. */
	readonly limited: (used: string, limit: string) => string;
	/** The text of an unlimited quota, with the usage already formatted. */
	readonly unlimited: (used: string) => string;
	readonly usage: QuotaUsage;
}

/** From this share of a quota on, its bar turns orange. */
const NEARLY_FULL_PERCENT = 90;

/** How full a quota is, from 0 to 100; a quota of 0 is full once anything is used. */
function percentOf({ limit, used }: QuotaUsage): number {
	if (limit === null) return 0;
	if (limit <= 0) return used > 0 ? 100 : 0;
	return Math.min(100, (used / limit) * 100);
}

/**
 * One quota as a row: its name, a thin bar and the usage against the limit;
 * an unlimited quota has no bar. Stacked on small screens: name and usage,
 * then the bar.
 */
function UsageMeter({ format, label, limited, unlimited, usage }: UsageMeterProps) {
	const used = format(usage.used);
	const value = <span className='text-right font-mono text-[13px] text-muted-foreground tabular-nums sm:order-3'>{usage.limit === null ? unlimited(used) : limited(used, format(usage.limit))}</span>;
	if (usage.limit === null) {
		return (
			<div className='grid grid-cols-[1fr_auto] items-center gap-x-6 border-b border-border/60 py-3 sm:grid-cols-[1fr_11rem_10rem]'>
				<span className='text-sm'>{label}</span>
				{value}
			</div>
		);
	}
	const percent = percentOf(usage);
	return (
		<Progress
			className={cn(
				'grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-b border-border/60 py-3 sm:grid-cols-[1fr_11rem_10rem]',
				'[&>[data-slot=progress-track]]:col-span-2 [&>[data-slot=progress-track]]:h-1 sm:[&>[data-slot=progress-track]]:order-2 sm:[&>[data-slot=progress-track]]:col-span-1',
				percent >= NEARLY_FULL_PERCENT && '[&_[data-slot=progress-indicator]]:bg-orange-700 dark:[&_[data-slot=progress-indicator]]:bg-orange-400'
			)}
			value={percent}
		>
			<ProgressLabel className='font-normal'>{label}</ProgressLabel>
			{value}
		</Progress>
	);
}

/** A group of quotas under a small heading: the account, or one owned workspace. */
function UsageGroup({ children, title }: { readonly children: ReactNode; readonly title: string }) {
	return (
		<div className='flex flex-col'>
			<h3 className='mb-1 text-xs font-medium text-muted-foreground'>{title}</h3>
			{children}
		</div>
	);
}

/**
 * The usage of the user's own plan: workspaces owned, API renders this month
 * and image storage, then editors, templates and API keys for each workspace
 * they own. Workspaces of others never count here (`SharedWorkspaces`).
 */
export async function PlanUsage({ usage }: PlanUsageProps) {
	const t = await getT();
	const locale = await getLocale();
	const numbers = new Intl.NumberFormat(locale);
	const count = (value: number) => numbers.format(value);
	const bytes = (value: number) => formatBytes(locale, value);
	const limited = (used: string, limit: string) => t('billing.usage.limited', { limit, used });
	const unlimited = (used: string) => t('billing.usage.unlimited', { used });
	const meter = { limited, unlimited };

	return (
		<div className='flex flex-col gap-7'>
			<UsageGroup title={t('billing.usage.account')}>
				<UsageMeter {...meter} format={count} label={t('billing.usage.workspaces')} usage={usage.workspaces} />
				<UsageMeter {...meter} format={count} label={t('billing.usage.renders')} usage={usage.renders} />
				<UsageMeter {...meter} format={bytes} label={t('billing.usage.storage')} usage={usage.storageBytes} />
			</UsageGroup>
			{usage.ownedWorkspaces.map(workspace => (
				<UsageGroup key={workspace.id} title={workspace.name}>
					<UsageMeter {...meter} format={count} label={t('billing.usage.editors')} usage={workspace.editors} />
					<UsageMeter {...meter} format={count} label={t('billing.usage.templates')} usage={workspace.templates} />
					<UsageMeter {...meter} format={count} label={t('billing.usage.apiKeys')} usage={workspace.apiKeys} />
				</UsageGroup>
			))}
		</div>
	);
}
