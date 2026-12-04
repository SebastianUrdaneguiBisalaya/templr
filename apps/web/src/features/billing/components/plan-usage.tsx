import type { QuotaUsage, UsageOverview } from '@templr/billing';
import { Progress, ProgressLabel } from '@templr/ui/components/progress';
import { getLocale, getT } from '@/lib/i18n';
import { formatBytes } from '../format';

interface PlanUsageProps {
	/** Whether the user has a subscription: without one, their own plan is not shown. */
	readonly subscribed: boolean;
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

/** How full a quota is, from 0 to 100; a quota of 0 is full once anything is used. */
function percentOf({ limit, used }: QuotaUsage): number {
	if (limit === null) return 0;
	if (limit <= 0) return used > 0 ? 100 : 0;
	return Math.min(100, (used / limit) * 100);
}

/** One quota: its name, the usage against the limit and a progress bar; an unlimited quota shows only the usage. */
function UsageMeter({ format, label, limited, unlimited, usage }: UsageMeterProps) {
	const used = format(usage.used);
	if (usage.limit === null) {
		return (
			<div className='flex flex-wrap gap-3'>
				<span className='text-sm font-medium'>{label}</span>
				<span className='ml-auto text-sm text-muted-foreground tabular-nums'>{unlimited(used)}</span>
			</div>
		);
	}
	return (
		<Progress value={percentOf(usage)}>
			<ProgressLabel>{label}</ProgressLabel>
			<span className='ml-auto text-sm text-muted-foreground tabular-nums'>{limited(used, format(usage.limit))}</span>
		</Progress>
	);
}

/**
 * The plan usage, in two parts that never mix. "Your plan": workspaces owned,
 * API renders this month and image storage, then editors, templates and API
 * keys for each workspace the user owns, all against their own plan;
 * unlimited quotas show the usage without a bar. "Workspaces of others": the
 * workspaces they belong to without owning them, with whose plan each uses;
 * nothing of them counts against the user's plan.
 */
export async function PlanUsage({ subscribed, usage }: PlanUsageProps) {
	const t = await getT();
	const locale = await getLocale();
	const numbers = new Intl.NumberFormat(locale);
	const count = (value: number) => numbers.format(value);
	const bytes = (value: number) => formatBytes(locale, value);
	const limited = (used: string, limit: string) => t('billing.usage.limited', { limit, used });
	const unlimited = (used: string) => t('billing.usage.unlimited', { used });

	return (
		<>
			{subscribed && (
				<section className='flex flex-col gap-3'>
					<div className='flex flex-col gap-1'>
						<h2 className='text-sm font-medium'>{t('billing.usage.title')}</h2>
						<p className='text-sm text-muted-foreground'>{t('billing.usage.description')}</p>
					</div>
					<div className='grid gap-6 rounded-xl border bg-card p-5 sm:grid-cols-3'>
						<UsageMeter format={count} label={t('billing.usage.workspaces')} limited={limited} unlimited={unlimited} usage={usage.workspaces} />
						<UsageMeter format={count} label={t('billing.usage.renders')} limited={limited} unlimited={unlimited} usage={usage.renders} />
						<UsageMeter format={bytes} label={t('billing.usage.storage')} limited={limited} unlimited={unlimited} usage={usage.storageBytes} />
					</div>
					{usage.ownedWorkspaces.map(workspace => (
						<div className='flex flex-col gap-4 rounded-xl border bg-card p-5' key={workspace.id}>
							<h3 className='text-sm font-medium'>{workspace.name}</h3>
							<div className='grid gap-6 sm:grid-cols-3'>
								<UsageMeter format={count} label={t('billing.usage.editors')} limited={limited} unlimited={unlimited} usage={workspace.editors} />
								<UsageMeter format={count} label={t('billing.usage.templates')} limited={limited} unlimited={unlimited} usage={workspace.templates} />
								<UsageMeter format={count} label={t('billing.usage.apiKeys')} limited={limited} unlimited={unlimited} usage={workspace.apiKeys} />
							</div>
						</div>
					))}
				</section>
			)}
			{usage.sharedWorkspaces.length > 0 && (
				<section className='flex flex-col gap-3'>
					<div className='flex flex-col gap-1'>
						<h2 className='text-sm font-medium'>{t('billing.usage.shared.title')}</h2>
						<p className='text-sm text-muted-foreground'>{t('billing.usage.shared.description')}</p>
					</div>
					<ul className='divide-y rounded-xl border bg-card'>
						{usage.sharedWorkspaces.map(workspace => (
							<li className='flex flex-wrap items-center justify-between gap-2 px-5 py-3' key={workspace.id}>
								<span className='text-sm font-medium'>{workspace.name}</span>
								<span className='text-sm text-muted-foreground'>
									{workspace.ownerName ? t('billing.usage.shared.owner', { name: workspace.ownerName }) : t('billing.usage.shared.ownerUnknown')}
								</span>
							</li>
						))}
					</ul>
				</section>
			)}
		</>
	);
}
