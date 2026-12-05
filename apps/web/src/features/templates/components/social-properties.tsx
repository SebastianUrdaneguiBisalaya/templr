'use client';

import { useTranslation } from '@templr/i18n/react';
import {
	MAX_SOCIAL_ICON_SIZE,
	MAX_SOCIAL_LINKS,
	MIN_SOCIAL_ICON_SIZE,
	SOCIAL_NETWORK_IDS,
	SOCIAL_NETWORKS,
	type SocialAttributes,
	type SocialLink,
	type SocialNetwork,
	socialAttributesSchema,
	socialLinkSchema,
} from '@templr/templates/schemas';
import { Alert, AlertDescription } from '@templr/ui/components/alert';
import { Button } from '@templr/ui/components/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Switch } from '@templr/ui/components/switch';
import { ToggleGroup, ToggleGroupItem } from '@templr/ui/components/toggle-group';
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { socialIconsInBucketAction } from '@/lib/assets/actions';
import { useTemplateBrand } from './brand-context';

/** The monochrome sets, in the order they are offered. */
const MONO_STYLES = ['black', 'gray', 'white'] as const;

const ALIGNMENTS = [
	{ icon: AlignLeftIcon, value: 'left' },
	{ icon: AlignCenterIcon, value: 'center' },
	{ icon: AlignRightIcon, value: 'right' },
] as const;

const NETWORK_ITEMS = SOCIAL_NETWORK_IDS.map(network => ({ label: SOCIAL_NETWORKS[network], value: network }));

const monoStyleSchema = socialAttributesSchema.shape.style.unwrap().exclude(['color']);
const alignmentSchema = socialAttributesSchema.shape.alignment.unwrap();
const networkSchema = socialLinkSchema.shape.network;
const sizeSchema = socialAttributesSchema.shape.size.unwrap();

/** Changes one attribute of the selected social block. */
type SetSocialAttribute = <K extends keyof SocialAttributes>(name: K, value: SocialAttributes[K]) => void;

interface SocialPropertiesProps {
	readonly attributes: SocialAttributes;
	readonly onChange: SetSocialAttribute;
}

interface LinkRowProps {
	readonly index: number;
	readonly link: SocialLink;
	readonly links: readonly SocialLink[];
	readonly onLinksChange: (links: SocialLink[]) => void;
}

/** One network of the block: its network, its URL (applied when valid, on blur or Enter), and moving or removing it. */
function LinkRow({ index, link, links, onLinksChange }: LinkRowProps) {
	const { t } = useTranslation();
	const id = useId();
	const [invalid, setInvalid] = useState(false);
	const name = SOCIAL_NETWORKS[link.network];

	function update(changes: Partial<SocialLink>) {
		onLinksChange(links.map((current, position) => (position === index ? { ...current, ...changes } : current)));
	}

	function move(offset: -1 | 1) {
		const next = [...links];
		const [moved] = next.splice(index, 1);
		if (moved === undefined) return;
		next.splice(index + offset, 0, moved);
		onLinksChange(next);
	}

	function commitUrl(input: HTMLInputElement) {
		const url = input.value.trim();
		const parsed = socialLinkSchema.shape.url.safeParse(url);
		setInvalid(!parsed.success);
		if (parsed.success && parsed.data !== link.url) update({ url: parsed.data });
	}

	return (
		<li className='flex flex-col gap-1.5 rounded-md border p-2'>
			<div className='flex items-center gap-1'>
				<Select
					items={NETWORK_ITEMS}
					onValueChange={value => {
						const network = networkSchema.safeParse(value);
						if (network.success) update({ network: network.data });
					}}
					value={link.network}
				>
					<SelectTrigger aria-label={t('templates.editor.social.network')} className='h-8 flex-1' size='sm'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{NETWORK_ITEMS.map(item => (
							<SelectItem key={item.value} value={item.value}>
								{item.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Button aria-label={t('templates.editor.social.moveUp', { name })} disabled={index === 0} onClick={() => move(-1)} size='icon-sm' variant='ghost'>
					<ArrowUpIcon />
				</Button>
				<Button aria-label={t('templates.editor.social.moveDown', { name })} disabled={index === links.length - 1} onClick={() => move(1)} size='icon-sm' variant='ghost'>
					<ArrowDownIcon />
				</Button>
				<Button aria-label={t('templates.editor.social.remove', { name })} onClick={() => onLinksChange(links.filter((_, position) => position !== index))} size='icon-sm' variant='ghost'>
					<Trash2Icon />
				</Button>
			</div>
			<Field data-invalid={invalid || undefined}>
				<FieldLabel className='sr-only' htmlFor={id}>
					{t('templates.editor.social.url', { name })}
				</FieldLabel>
				<Input
					aria-invalid={invalid || undefined}
					className='h-8 text-xs'
					defaultValue={link.url}
					id={id}
					onBlur={event => commitUrl(event.currentTarget)}
					onKeyDown={event => {
						if (event.key === 'Enter') event.currentTarget.blur();
						if (event.key === 'Escape') {
							event.currentTarget.value = link.url;
							setInvalid(false);
							event.currentTarget.blur();
						}
					}}
					placeholder='https://'
					type='url'
				/>
				{invalid && <FieldError>{t('templates.editor.social.urlInvalid')}</FieldError>}
			</Field>
		</li>
	);
}

/**
 * The Properties tab of a selected social block: its networks and links
 * (added, removed and reordered) or those of the template's brand kit, the icon style (color logos, or monochrome
 * icons in black, gray or white), the icon size and the alignment. When the
 * instance has no bucket, it warns that emails load the icons from the
 * instance, which must then be reachable from the internet.
 */
export function SocialProperties({ attributes, onChange }: SocialPropertiesProps) {
	const { t } = useTranslation();
	const sizeId = useId();
	const { alignment, brandLinks, links, size, style } = attributes;
	const { brand } = useTemplateBrand();
	const [inBucket, setInBucket] = useState(true);

	useEffect(() => {
		let active = true;
		void socialIconsInBucketAction().then(result => {
			if (active) setInBucket(result);
		});
		return () => {
			active = false;
		};
	}, []);
	const used = new Set(links.map(link => link.network));
	const nextNetwork: SocialNetwork = SOCIAL_NETWORK_IDS.find(network => !used.has(network)) ?? SOCIAL_NETWORK_IDS[0];

	function commitSize(input: HTMLInputElement) {
		const parsed = sizeSchema.safeParse(Number(input.value));
		if (parsed.success && parsed.data !== size) onChange('size', parsed.data);
		else input.value = String(size);
	}

	return (
		<div className='flex flex-col gap-5'>
			{!inBucket && (
				<Alert>
					<TriangleAlertIcon />
					<AlertDescription>{t('templates.editor.social.publicUrlWarning')}</AlertDescription>
				</Alert>
			)}
			<section className='flex flex-col gap-2'>
				<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.social.networks')}</h3>
				<Field orientation='horizontal'>
					<Switch checked={brandLinks} id={`${sizeId}-brand`} onCheckedChange={checked => onChange('brandLinks', checked)} />
					<FieldLabel htmlFor={`${sizeId}-brand`}>{t('templates.editor.social.brandLinks')}</FieldLabel>
				</Field>
				{brandLinks && (
					<FieldDescription>{brand.socialLinks.length === 0 ? t('templates.editor.social.brandLinksEmpty') : t('templates.editor.social.brandLinksDescription')}</FieldDescription>
				)}
			</section>
			{!brandLinks && (
				<section className='flex flex-col gap-2'>
					{links.length > 0 && (
						<ul className='flex flex-col gap-2'>
							{links.map((link, index) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: links may repeat a network; with its content in the key, a row is remounted when it changes or moves.
								<LinkRow index={index} key={`${index}-${link.network}-${link.url}`} link={link} links={links} onLinksChange={next => onChange('links', next)} />
							))}
						</ul>
					)}
					<Button disabled={links.length >= MAX_SOCIAL_LINKS} onClick={() => onChange('links', [...links, { network: nextNetwork, url: '' }])} size='sm' variant='outline'>
						<PlusIcon />
						{t('templates.editor.social.add')}
					</Button>
				</section>
			)}

			<section className='flex flex-col gap-2'>
				<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.social.icons')}</h3>
				<Field orientation='horizontal'>
					<Switch checked={style === 'color'} id={`${sizeId}-color`} onCheckedChange={checked => onChange('style', checked ? 'color' : 'black')} />
					<FieldLabel htmlFor={`${sizeId}-color`}>{t('templates.editor.social.colorIcons')}</FieldLabel>
				</Field>
				{style !== 'color' && (
					<ToggleGroup
						aria-label={t('templates.editor.social.monoColor')}
						onValueChange={value => {
							const parsed = monoStyleSchema.safeParse(value[0]);
							if (parsed.success) onChange('style', parsed.data);
						}}
						size='sm'
						value={[style]}
						variant='outline'
					>
						{MONO_STYLES.map(mono => (
							<ToggleGroupItem key={mono} value={mono}>
								{t(`templates.editor.social.mono.${mono}`)}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				)}
				<Field>
					<FieldLabel htmlFor={sizeId}>{t('templates.editor.social.size')}</FieldLabel>
					<Input
						className='h-8'
						defaultValue={size}
						id={sizeId}
						inputMode='numeric'
						key={size}
						max={MAX_SOCIAL_ICON_SIZE}
						min={MIN_SOCIAL_ICON_SIZE}
						onBlur={event => commitSize(event.currentTarget)}
						onKeyDown={event => {
							if (event.key === 'Enter') event.currentTarget.blur();
							if (event.key === 'Escape') {
								event.currentTarget.value = String(size);
								event.currentTarget.blur();
							}
						}}
						step={1}
						type='number'
					/>
					<FieldDescription>{t('templates.editor.social.sizeHint', { max: MAX_SOCIAL_ICON_SIZE, min: MIN_SOCIAL_ICON_SIZE })}</FieldDescription>
				</Field>
			</section>

			<section className='flex flex-col gap-2'>
				<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.social.alignment')}</h3>
				<ToggleGroup
					aria-label={t('templates.editor.social.alignment')}
					onValueChange={value => {
						const parsed = alignmentSchema.safeParse(value[0]);
						if (parsed.success) onChange('alignment', parsed.data);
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
		</div>
	);
}
