'use client';

import { useTranslation } from '@templr/i18n/react';
import { MAX_SPACER_HEIGHT, MIN_SPACER_HEIGHT, spacerHeightSchema } from '@templr/templates/schemas';
import { Field, FieldDescription, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { useId } from 'react';

interface SpacerPropertiesProps {
	/** The spacer's height, in pixels. */
	readonly height: number;
	/** Sets the spacer's height, in pixels; only called with a valid height. */
	readonly onHeightChange: (height: number) => void;
}

/**
 * The Properties tab of a selected spacer: its height, in pixels, saved when
 * the input loses focus or on Enter. A height out of range
 * ({@link spacerHeightSchema}) is not applied and the input goes back to the
 * current one; Escape restores it too. Remounted when the height changes in
 * the document (see its `key`).
 */
export function SpacerProperties({ height, onHeightChange }: SpacerPropertiesProps) {
	const { t } = useTranslation();
	const id = useId();

	function commit(input: HTMLInputElement) {
		const parsed = spacerHeightSchema.safeParse(Number(input.value));
		if (parsed.success && parsed.data !== height) onHeightChange(parsed.data);
		else input.value = String(height);
	}

	return (
		<Field>
			<FieldLabel htmlFor={id}>{t('templates.editor.spacer.height')}</FieldLabel>
			<Input
				className='h-8'
				defaultValue={height}
				id={id}
				inputMode='numeric'
				max={MAX_SPACER_HEIGHT}
				min={MIN_SPACER_HEIGHT}
				onBlur={event => commit(event.currentTarget)}
				onKeyDown={event => {
					if (event.key === 'Enter') event.currentTarget.blur();
					if (event.key === 'Escape') {
						event.currentTarget.value = String(height);
						event.currentTarget.blur();
					}
				}}
				step={1}
				type='number'
			/>
			<FieldDescription>{t('templates.editor.spacer.heightHint', { max: MAX_SPACER_HEIGHT, min: MIN_SPACER_HEIGHT })}</FieldDescription>
		</Field>
	);
}
