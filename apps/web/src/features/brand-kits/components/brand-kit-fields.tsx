'use client';

import { Field, FieldDescription, FieldError, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Textarea } from '@templr/ui/components/textarea';
import { type Control, Controller, type FieldPathByValue } from 'react-hook-form';
import type { BrandKitFormValues } from '../schemas';

interface BaseFieldProps<T> {
	readonly control: Control<BrandKitFormValues>;
	readonly description?: string;
	readonly label: string;
	readonly name: FieldPathByValue<BrandKitFormValues, T>;
}

/** The id of a field's input: its path, which is unique in the form. */
const idOf = (name: string) => `brand-kit-${name.replaceAll('.', '-')}`;

/** A color token: a color input beside the hex value, which can also be typed. */
export function ColorField({ control, label, name }: BaseFieldProps<string>) {
	const id = idOf(name);
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<FieldLabel htmlFor={id}>{label}</FieldLabel>
					<div className='flex items-center gap-2'>
						<Input
							aria-label={label}
							className='h-9 w-12 shrink-0 cursor-pointer p-1'
							disabled={field.disabled}
							onChange={event => field.onChange(event.target.value)}
							type='color'
							value={/^#[0-9a-f]{6}$/i.test(field.value) ? field.value : '#000000'}
						/>
						<Input {...field} aria-invalid={fieldState.invalid} className='font-mono' id={id} maxLength={7} spellCheck={false} />
					</div>
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}

interface NumberFieldProps extends BaseFieldProps<number> {
	readonly max: number;
	readonly min: number;
	/** The unit shown after the label, e.g. `px`. */
	readonly unit?: string;
}

/** A whole number within `min` and `max`; an empty input is reported as invalid. */
export function NumberField({ control, description, label, max, min, name, unit }: NumberFieldProps) {
	const id = idOf(name);
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<FieldLabel htmlFor={id}>{unit ? `${label} (${unit})` : label}</FieldLabel>
					<Input
						aria-invalid={fieldState.invalid}
						disabled={field.disabled}
						id={id}
						max={max}
						min={min}
						name={field.name}
						onBlur={field.onBlur}
						onChange={event => field.onChange(event.target.valueAsNumber)}
						ref={field.ref}
						step={1}
						type='number'
						value={Number.isNaN(field.value) ? '' : field.value}
					/>
					{description && <FieldDescription>{description}</FieldDescription>}
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}

interface SelectFieldProps extends BaseFieldProps<string> {
	/** The values offered; the field's schema only accepts these. */
	readonly items: readonly { readonly label: string; readonly value: string }[];
}

/** One of a fixed set of values. */
export function SelectField({ control, description, items, label, name }: SelectFieldProps) {
	const id = idOf(name);
	return (
		<Controller
			control={control}
			name={name}
			render={({ field }) => (
				<Field>
					<FieldLabel htmlFor={id}>{label}</FieldLabel>
					<Select
						disabled={field.disabled}
						items={items}
						onValueChange={value => {
							const item = items.find(candidate => candidate.value === value);
							if (item) field.onChange(item.value);
						}}
						value={field.value}
					>
						<SelectTrigger className='w-full' id={id}>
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
					{description && <FieldDescription>{description}</FieldDescription>}
				</Field>
			)}
		/>
	);
}

interface TextInputFieldProps extends BaseFieldProps<string> {
	/** Shows a multi-line text area instead of an input. */
	readonly multiline?: boolean;
	readonly placeholder?: string;
}

/** A text, with an optional description under it. */
export function TextInputField({ control, description, label, multiline = false, name, placeholder }: TextInputFieldProps) {
	const id = idOf(name);
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<FieldLabel htmlFor={id}>{label}</FieldLabel>
					{multiline ? (
						<Textarea {...field} aria-invalid={fieldState.invalid} id={id} placeholder={placeholder} rows={4} />
					) : (
						<Input {...field} aria-invalid={fieldState.invalid} id={id} placeholder={placeholder} />
					)}
					{description && <FieldDescription>{description}</FieldDescription>}
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}
