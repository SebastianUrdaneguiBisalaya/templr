'use client';

import { Field, FieldError, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

interface TextFieldProps<T extends FieldValues> {
	readonly autoComplete?: string;
	readonly control: Control<T>;
	readonly label: string;
	readonly name: FieldPath<T>;
	readonly placeholder?: string;
	/** Marks the input as required; its label shows a red asterisk (global CSS). */
	readonly required?: boolean;
	readonly type?: 'email' | 'text';
}

/** A labelled input bound to a React Hook Form field, showing its Zod error below. */
export function TextField<T extends FieldValues>({ autoComplete, control, label, name, placeholder, required, type = 'text' }: TextFieldProps<T>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<FieldLabel htmlFor={name}>{label}</FieldLabel>
					<Input {...field} aria-invalid={fieldState.invalid} autoComplete={autoComplete} id={name} placeholder={placeholder} required={required} type={type} />
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}
