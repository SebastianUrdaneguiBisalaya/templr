'use client';

import { OTP_LENGTH } from '@templr/auth/sign-in-methods';
import { Field, FieldError, FieldLabel } from '@templr/ui/components/field';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@templr/ui/components/input-otp';
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

interface CodeFieldProps<T extends FieldValues> {
	readonly control: Control<T>;
	readonly label: string;
	readonly name: FieldPath<T>;
}

const SLOTS = Array.from({ length: OTP_LENGTH }, (_, index) => index);

/** The emailed one-time code, one slot per digit, showing its Zod error below. */
export function CodeField<T extends FieldValues>({ control, label, name }: CodeFieldProps<T>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field data-invalid={fieldState.invalid}>
					<FieldLabel htmlFor={name}>{label}</FieldLabel>
					<InputOTP
						aria-invalid={fieldState.invalid}
						autoComplete='one-time-code'
						id={name}
						inputMode='numeric'
						maxLength={OTP_LENGTH}
						name={field.name}
						onBlur={field.onBlur}
						onChange={field.onChange}
						value={field.value}
					>
						<InputOTPGroup>
							{SLOTS.map(index => (
								<InputOTPSlot index={index} key={index} />
							))}
						</InputOTPGroup>
					</InputOTP>
					{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
				</Field>
			)}
		/>
	);
}
