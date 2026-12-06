'use client';

import { useTranslation } from '@templr/i18n/react';
import { FieldDescription } from '@templr/ui/components/field';
import { BLOCK_TOKEN_PROPERTIES, readStyleToken, writeStyleToken } from '../brand-styles';
import { BrandTokenSelect } from './brand-token-select';

interface BlockBrandPropertiesProps {
	/** Stores the new inline style of the block. */
	readonly onStyleChange: (style: string) => void;
	/** The inline style of the selected block. */
	readonly style: string;
}

/**
 * The brand tokens of the selected block: its text color, background, font
 * and border radius can take a token of the template's brand kit instead of
 * a value, so changing the brand kit restyles it.
 */
export function BlockBrandProperties({ onStyleChange, style }: BlockBrandPropertiesProps) {
	const { t } = useTranslation();

	return (
		<section className='flex flex-col gap-2 border-t pt-4'>
			<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.brand.blockTitle')}</h3>
			<FieldDescription className='text-xs'>{t('templates.editor.brand.blockDescription')}</FieldDescription>
			{BLOCK_TOKEN_PROPERTIES.map(property => (
				<BrandTokenSelect
					key={property.id}
					kind={property.kind}
					label={t(`templates.editor.brand.properties.${property.id}`)}
					onChange={token => onStyleChange(writeStyleToken(style, property.css, token))}
					value={readStyleToken(style, property.css)}
				/>
			))}
		</section>
	);
}
