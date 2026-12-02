'use client';

import { useTranslation } from '@templr/i18n/react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@templr/ui/components/breadcrumb';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import { NAV_ITEMS, withoutLocale } from '../navigation';
import { useBreadcrumbLabels } from './breadcrumb-labels';
import { PageActionsSlot } from './page-actions';

interface Crumb {
	readonly href: string;
	readonly label: string;
}

/**
 * The breadcrumbs of nested pages (e.g. a template), built from the URL; a
 * page can relabel or hide segments (`BreadcrumbLabels`). Top-level pages
 * render nothing: their title already names them. A page can put its actions
 * at the right end of the row (`PageActions`).
 */
export function PageHeader() {
	const { t } = useTranslation();
	const segments = withoutLocale(usePathname()).split('/').filter(Boolean);
	const labels = useBreadcrumbLabels();

	if (segments.length < 2) return null;

	const crumbs: Crumb[] = segments.flatMap((segment, index) => {
		const href = `/${segments.slice(0, index + 1).join('/')}`;
		const item = NAV_ITEMS.find(nav => nav.href === href);
		if (item) return [{ href, label: t(`dashboard.nav.${item.label}`) }];
		const label = Object.hasOwn(labels, segment) ? labels[segment] : decodeURIComponent(segment);
		return label === null || label === undefined ? [] : [{ href, label }];
	});

	return (
		<header className='flex h-12 shrink-0 items-center justify-between gap-4 border-b px-4'>
			<Breadcrumb className='min-w-0'>
				<BreadcrumbList>
					{crumbs.map((crumb, index) => (
						<Fragment key={crumb.href}>
							{index > 0 && <BreadcrumbSeparator />}
							<BreadcrumbItem>
								{index === crumbs.length - 1 ? <BreadcrumbPage>{crumb.label}</BreadcrumbPage> : <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>}
							</BreadcrumbItem>
						</Fragment>
					))}
				</BreadcrumbList>
			</Breadcrumb>
			<PageActionsSlot />
		</header>
	);
}
