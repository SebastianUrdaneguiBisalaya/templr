'use client';

import { useTranslation } from '@templr/i18n/react';
import { ToggleGroup, ToggleGroupItem } from '@templr/ui/components/toggle-group';
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from 'lucide-react';

const ALIGNMENTS = [
	{ icon: AlignLeftIcon, value: 'left' },
	{ icon: AlignCenterIcon, value: 'center' },
	{ icon: AlignRightIcon, value: 'right' },
] as const;

interface ImageAlignmentPropertiesProps {
	/** The image's `alignment` attribute; images without one are centered. */
	readonly alignment: string;
	readonly onChange: (alignment: 'center' | 'left' | 'right') => void;
}

/** Where the selected image is placed: left, center or right. */
export function ImageAlignmentProperties({ alignment, onChange }: ImageAlignmentPropertiesProps) {
	const { t } = useTranslation();

	return (
		<section className='flex items-center justify-between gap-2'>
			<h3 className='text-xs text-muted-foreground'>{t('templates.editor.social.alignment')}</h3>
			<ToggleGroup
				aria-label={t('templates.editor.social.alignment')}
				onValueChange={value => {
					const next = ALIGNMENTS.find(option => option.value === value[0]);
					if (next) onChange(next.value);
				}}
				size='sm'
				value={[alignment]}
				variant='outline'
			>
				{ALIGNMENTS.map(({ icon: Icon, value }) => (
					<ToggleGroupItem aria-label={t(`templates.editor.social.align.${value}`)} key={value} value={value}>
						<Icon />
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</section>
	);
}
