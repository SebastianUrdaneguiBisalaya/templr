'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Calendar } from '@templr/ui/components/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@templr/ui/components/popover';
import { CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import { enUS, es } from 'react-day-picker/locale';
import { fromDateValue, maxExpirationDate, minExpirationDate, toDateValue } from '../schemas';

/** The calendar locale of each app locale. */
const CALENDAR_LOCALES = { en: enUS, es } as const;

interface ExpirationDatePickerProps {
	readonly id: string;
	readonly invalid: boolean;
	readonly onChange: (value: string) => void;
	/** The selected day as `YYYY-MM-DD`, or empty for none. */
	readonly value: string;
}

/** A button that opens a calendar to pick a key's custom expiration date, from tomorrow to one year ahead. */
export function ExpirationDatePicker({ id, invalid, onChange, value }: ExpirationDatePickerProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const [open, setOpen] = useState(false);
	const selected = fromDateValue(value) ?? undefined;
	const min = fromDateValue(minExpirationDate()) ?? undefined;
	const max = fromDateValue(maxExpirationDate()) ?? undefined;
	const label = selected ? new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(selected) : t('apiKeys.form.datePlaceholder');

	return (
		<Popover onOpenChange={setOpen} open={open}>
			<PopoverTrigger
				render={<Button aria-invalid={invalid} className='w-full justify-start font-normal data-[empty=true]:text-muted-foreground' data-empty={!selected} id={id} variant='outline' />}
			>
				<CalendarIcon />
				{label}
			</PopoverTrigger>
			<PopoverContent align='start' className='w-auto p-0'>
				<Calendar
					autoFocus
					defaultMonth={selected ?? min}
					disabled={min && max ? [{ before: min }, { after: max }] : undefined}
					endMonth={max}
					locale={CALENDAR_LOCALES[locale]}
					mode='single'
					onSelect={date => {
						if (!date) return;
						onChange(toDateValue(date));
						setOpen(false);
					}}
					selected={selected}
					startMonth={min}
				/>
			</PopoverContent>
		</Popover>
	);
}
