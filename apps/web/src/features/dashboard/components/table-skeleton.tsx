import { Skeleton } from '@templr/ui/components/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';

interface TableSkeletonProps {
	/** Whether the last column holds the row actions. */
	readonly actions?: boolean;
	/** The column headings, already translated. */
	readonly columns: readonly string[];
	/** How many placeholder rows to show. */
	readonly rows?: number;
}

/** A table while its rows load: the real headings and placeholder cells. */
export function TableSkeleton({ actions = true, columns, rows = 5 }: TableSkeletonProps) {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					{columns.map(column => (
						<TableHead key={column}>{column}</TableHead>
					))}
					{actions && <TableHead className='w-12' />}
				</TableRow>
			</TableHeader>
			<TableBody>
				{Array.from({ length: rows }, (_, row) => (
					// The rows are placeholders with no identity; their order never changes.
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
					<TableRow key={row}>
						{columns.map(column => (
							<TableCell key={column}>
								<Skeleton className='h-4 w-24' />
							</TableCell>
						))}
						{actions && (
							<TableCell>
								<Skeleton className='size-8' />
							</TableCell>
						)}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
