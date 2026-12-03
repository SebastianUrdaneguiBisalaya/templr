'use client';

import { SORT_ORDERS } from '@templr/database/pagination';
import { useTranslation } from '@templr/i18n/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { useQueryStates } from 'nuqs';
import { z } from 'zod';
import { cursorParam, orderParam } from '../list-search-params';

const orderSchema = z.enum(SORT_ORDERS);

/**
 * Sorts a list by last update, newest or oldest first. The order lives in the
 * URL (`order`, through `nuqs`); changing it goes back to the first page and
 * renders the list again on the server.
 */
export function OrderSelect() {
	const { t } = useTranslation();
	const [{ order }, setParams] = useQueryStates({ cursor: cursorParam, order: orderParam }, { shallow: false });
	const items = [
		{ label: t('lists.order.desc'), value: 'desc' },
		{ label: t('lists.order.asc'), value: 'asc' },
	];

	return (
		<Select
			items={items}
			onValueChange={value => {
				const parsed = orderSchema.safeParse(value);
				if (parsed.success) void setParams({ cursor: null, order: parsed.data });
			}}
			value={order}
		>
			<SelectTrigger aria-label={t('lists.order.label')} className='w-56'>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{items.map(item => (
					<SelectItem key={item.value} value={item.value}>
						{item.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
