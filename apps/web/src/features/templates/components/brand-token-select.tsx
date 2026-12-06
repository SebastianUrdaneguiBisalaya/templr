'use client';

import type { BrandTokenKind, BrandTokenName } from '@templr/brand-kits/tokens';
import { useTranslation } from '@templr/i18n/react';
import { Field, FieldLabel } from '@templr/ui/components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { useId } from 'react';
import { isBrandTokenName, tokensOfKind } from '../brand-styles';
import { useTemplateBrand } from './brand-context';

/** The value of the choice without a token. */
const CUSTOM = 'custom';

interface BrandTokenSelectProps {
	readonly kind: BrandTokenKind;
	readonly label: string;
	/** Called with the chosen token, or `null` for a custom value. */
	readonly onChange: (token: BrandTokenName | null) => void;
	/** The token the style references, or `null` for a custom value. */
	readonly value: BrandTokenName | null;
}

/** A swatch of a color token, or nothing for other tokens. */
function Swatch({ kind, value }: { readonly kind: BrandTokenKind; readonly value: string | undefined }) {
	if (kind !== 'color' || value === undefined) return null;
	return <span aria-hidden className='size-3.5 shrink-0 rounded-full border' style={{ background: value }} />;
}

/**
 * One style that can take a brand token: a select with the tokens of its kind
 * (colors with a swatch of the brand kit's value) and "Custom", which keeps
 * the value set in the inspector.
 */
export function BrandTokenSelect({ kind, label, onChange, value }: BrandTokenSelectProps) {
	const { t } = useTranslation();
	const { brand } = useTemplateBrand();
	const id = useId();
	const items = [{ label: t('templates.editor.brand.custom'), value: CUSTOM }, ...tokensOfKind(kind).map(token => ({ label: t(`templates.editor.brand.tokens.${token}`), value: token }))];

	return (
		<Field orientation='horizontal'>
			<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={id}>
				{label}
			</FieldLabel>
			<Select
				items={items}
				onValueChange={next => {
					if (next === CUSTOM) onChange(null);
					else if (typeof next === 'string' && isBrandTokenName(next)) onChange(next);
				}}
				value={value ?? CUSTOM}
			>
				<SelectTrigger className='h-8 w-36 shrink-0 text-xs' id={id} size='sm'>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map(item => (
						<SelectItem className='text-xs' key={item.value} value={item.value}>
							<span className='flex items-center gap-2'>
								<Swatch kind={kind} value={isBrandTokenName(item.value) ? brand.tokens[item.value] : undefined} />
								{item.label}
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</Field>
	);
}
