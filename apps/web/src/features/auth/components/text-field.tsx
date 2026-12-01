'use client';

import { Field, FieldError, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import type { ReactNode } from 'react';
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

interface TextFieldProps<T extends FieldValues> {
	readonly autoComplete?: string;
	readonly control: Control<T>;
	readonly label: string;
	/** Shown next to the label, e.g. a "Forgot your password?" link. */
	readonly labelAction?: ReactNode;
	readonly name: FieldPath<T>;
	readonly placeholder?: string;
	readonly type?: 'email' | 'password' | 'text';
}

/** A labelled input bound to a React Hook Form field, showing its Zod error below. */
export function TextField<T extends FieldValues>({ autoComplete, control, label, labelAction, name, placeholder, type = 'text' }: TextFieldProps<T>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<div className='flex items-center justify-between'>
						<FieldLabel htmlFor={name}>{label}</FieldLabel>
						{labelAction}
					</div>
					<Input {...field} aria-invalid={fieldState.invalid} autoComplete={autoComplete} id={name} placeholder={placeholder} type={type} />
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}
