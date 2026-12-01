'use client';

import { useTranslation } from '@templr/i18n/react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@templr/ui/components/breadcrumb';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import { NAV_ITEMS, withoutLocale } from '../navigation';
import { useBreadcrumbTitle } from './breadcrumb-title';

interface Crumb {
	readonly href: string;
	readonly label: string;
}

/** The header of every protected page, with breadcrumbs built from the URL; a page can name the last one (`BreadcrumbTitle`). */
export function PageHeader() {
	const { t } = useTranslation();
	const segments = withoutLocale(usePathname()).split('/').filter(Boolean);
	const pageTitle = useBreadcrumbTitle();

	const crumbs: Crumb[] = segments.map((segment, index) => {
		const href = `/${segments.slice(0, index + 1).join('/')}`;
		const item = NAV_ITEMS.find(nav => nav.href === href);
		const isLast = index === segments.length - 1;
		return { href, label: item ? t(`dashboard.nav.${item.label}`) : isLast && pageTitle ? pageTitle : decodeURIComponent(segment) };
	});

	return (
		<header className='flex h-12 shrink-0 items-center border-b px-4'>
			<Breadcrumb>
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
		</header>
	);
}
