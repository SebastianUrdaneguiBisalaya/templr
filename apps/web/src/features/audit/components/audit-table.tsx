'use client';

import { useTranslation } from '@templr/i18n/react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@templr/ui/components/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { ArrowUpRightIcon } from 'lucide-react';
import Link from 'next/link';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { type BadgeTone, ToneBadge } from '@/features/dashboard/components/tone-badge';
import type { AuditEventDescription } from '../describe';

/** One event of the table, already formatted by the server. */
export interface AuditTableRow {
	readonly action: string;
	readonly actor: string;
	readonly date: string;
	readonly description: AuditEventDescription;
	readonly id: string;
	readonly tone: BadgeTone;
}

interface AuditTableProps {
	readonly rows: readonly AuditTableRow[];
}

/** One labeled value of the sheet. */
function Detail({ children, label }: { readonly children: ReactNode; readonly label: string }) {
	return (
		<div className='flex flex-col gap-1'>
			<dt className='text-xs text-muted-foreground'>{label}</dt>
			<dd className='text-sm wrap-break-word'>{children}</dd>
		</div>
	);
}

/**
 * The audit log table: date, actor, action and a summary of what changed.
 * Clicking a row (or pressing Enter on it) opens a sheet with every detail
 * of the event and, while the template or component exists, a link to it.
 */
export function AuditTable({ rows }: AuditTableProps) {
	const { t } = useTranslation();
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const selected = rows.find(row => row.id === selectedId);

	const openOnEnter = (id: string) => (event: KeyboardEvent<HTMLTableRowElement>) => {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			setSelectedId(id);
		}
	};

	return (
		<>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{t('audit.columns.date')}</TableHead>
						<TableHead>{t('audit.columns.actor')}</TableHead>
						<TableHead>{t('audit.columns.action')}</TableHead>
						<TableHead>{t('audit.columns.details')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map(row => (
						<TableRow
							aria-label={t('audit.openDetail', { action: row.action, date: row.date })}
							className='cursor-pointer'
							key={row.id}
							onClick={() => setSelectedId(row.id)}
							onKeyDown={openOnEnter(row.id)}
							tabIndex={0}
						>
							<TableCell className='font-mono text-[13px] text-muted-foreground tabular-nums'>{row.date}</TableCell>
							<TableCell>{row.actor}</TableCell>
							<TableCell>
								<ToneBadge tone={row.tone}>{row.action}</ToneBadge>
							</TableCell>
							<TableCell className='max-w-md truncate'>
								{row.description.subject ?? <span className='text-muted-foreground'>—</span>}
								{row.description.change && <span className='text-muted-foreground'> — {row.description.change}</span>}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<Sheet onOpenChange={open => !open && setSelectedId(null)} open={selected !== undefined}>
				<SheetContent>
					{selected && (
						<>
							<SheetHeader>
								<SheetTitle>{selected.action}</SheetTitle>
								<SheetDescription>{selected.date}</SheetDescription>
							</SheetHeader>
							<div className='flex flex-col gap-6 overflow-auto px-4 pb-4'>
								<dl className='flex flex-col gap-4'>
									<Detail label={t('audit.columns.actor')}>{selected.actor}</Detail>
									<Detail label={t('audit.columns.action')}>
										<ToneBadge tone={selected.tone}>{selected.action}</ToneBadge>
									</Detail>
									{selected.description.rows.map(detail => (
										<Detail key={detail.label} label={detail.label}>
											{detail.value}
										</Detail>
									))}
								</dl>
								{selected.description.href && (
									<Link className='inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline' href={selected.description.href}>
										{t('audit.detail.open', { resource: selected.description.resource })}
										<ArrowUpRightIcon className='size-4' />
									</Link>
								)}
							</div>
						</>
					)}
				</SheetContent>
			</Sheet>
		</>
	);
}
