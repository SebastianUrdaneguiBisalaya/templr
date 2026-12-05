'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
	BRAND_COLOR_NAMES,
	BRAND_FONT_IDS,
	BRAND_FONTS,
	type BrandKit,
	BUTTON_VARIANTS,
	MAX_BORDER_RADIUS,
	MAX_CONTENT_WIDTH,
	MAX_LOGO_WIDTH,
	MAX_SPACING,
	MIN_BORDER_RADIUS,
	MIN_CONTENT_WIDTH,
	MIN_LOGO_WIDTH,
	MIN_SPACING,
} from '@templr/brand-kits/schemas';
import { useTranslation } from '@templr/i18n/react';
import { MAX_SOCIAL_LINKS, SOCIAL_NETWORK_IDS, SOCIAL_NETWORKS } from '@templr/render/social';
import { Button } from '@templr/ui/components/button';
import { Field, FieldError } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { ImageIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { PageSection } from '@/features/dashboard/components/page-section';
import { useUnsavedChanges } from '@/features/dashboard/components/unsaved-changes';
import { AssetPickerDialog } from '@/features/templates/components/asset-picker-dialog';
import { updateBrandKitAction } from '@/lib/brand-kits/actions';
import { type BrandKitFormValues, brandKitFormSchema, DEFAULT_LOGO_WIDTH, toBrandKitFormValues, toBrandKitSettings } from '../schemas';
import { ColorField, NumberField, SelectField, TextInputField } from './brand-kit-fields';

const FONT_ITEMS = BRAND_FONT_IDS.map(font => ({ label: BRAND_FONTS[font].label, value: font }));
const NETWORK_ITEMS = SOCIAL_NETWORK_IDS.map(network => ({ label: SOCIAL_NETWORKS[network], value: network }));

interface BrandKitFormProps {
	readonly brandKit: BrandKit;
	/** Whether the user may change brand kits; viewers see the settings read-only. */
	readonly canEdit: boolean;
	readonly workspaceId: string;
}

/**
 * The settings of a brand kit, one section under another: name; colors;
 * typography and layout; logo; social links; legal links; and voice. Saved
 * as a whole with the button at the end; leaving with unsaved changes asks first.
 */
export function BrandKitForm({ brandKit, canEdit, workspaceId }: BrandKitFormProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => brandKitFormSchema(t), [t]);
	const values = useMemo(() => toBrandKitFormValues(brandKit), [brandKit]);
	const form = useForm<BrandKitFormValues>({ disabled: !canEdit, resolver: zodResolver(schema), values });
	const socialLinks = useFieldArray({ control: form.control, name: 'socialLinks' });
	const logoUrl = useWatch({ control: form.control, name: 'logo.url' });
	const [pickingLogo, setPickingLogo] = useState(false);
	const { isDirty, isSubmitting } = form.formState;

	useUnsavedChanges(canEdit && isDirty);

	async function onSubmit(submitted: BrandKitFormValues) {
		const updated = await updateBrandKitAction(workspaceId, brandKit.id, { name: submitted.name, settings: toBrandKitSettings(submitted) });
		if (!updated.ok) {
			toast.add({ title: updated.error.code === 'invalid_input' ? t('brandKits.settings.invalid') : t('brandKits.settings.failed'), type: 'error' });
			return;
		}
		form.reset(toBrandKitFormValues(updated.data));
		toast.add({ title: t('brandKits.settings.saved'), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<PageSection description={t('brandKits.settings.general.description')} title={t('brandKits.settings.general.title')}>
				<div className='max-w-xl'>
					<TextInputField control={form.control} label={t('brandKits.form.name')} name='name' placeholder={t('brandKits.form.namePlaceholder')} />
				</div>
			</PageSection>

			<PageSection description={t('brandKits.settings.colors.description')} title={t('brandKits.settings.colors.title')}>
				<div className='grid max-w-xl gap-4 sm:grid-cols-2'>
					{BRAND_COLOR_NAMES.map(color => (
						<ColorField control={form.control} key={color} label={t(`brandKits.settings.colors.${color}`)} name={`colors.${color}`} />
					))}
				</div>
			</PageSection>

			<PageSection description={t('brandKits.settings.layout.description')} title={t('brandKits.settings.layout.title')}>
				<div className='grid max-w-xl gap-4 sm:grid-cols-2'>
					<SelectField control={form.control} items={FONT_ITEMS} label={t('brandKits.settings.layout.headingFont')} name='fonts.heading' />
					<SelectField control={form.control} items={FONT_ITEMS} label={t('brandKits.settings.layout.bodyFont')} name='fonts.body' />
					<NumberField control={form.control} label={t('brandKits.settings.layout.contentWidth')} max={MAX_CONTENT_WIDTH} min={MIN_CONTENT_WIDTH} name='contentWidth' unit='px' />
					<NumberField control={form.control} label={t('brandKits.settings.layout.spacing')} max={MAX_SPACING} min={MIN_SPACING} name='spacing' unit='px' />
					<NumberField
						control={form.control}
						description={t('brandKits.settings.layout.radiusDescription')}
						label={t('brandKits.settings.layout.radius')}
						max={MAX_BORDER_RADIUS}
						min={MIN_BORDER_RADIUS}
						name='radius'
						unit='px'
					/>
					<SelectField
						control={form.control}
						items={BUTTON_VARIANTS.map(variant => ({ label: t(`brandKits.settings.layout.buttonVariants.${variant}`), value: variant }))}
						label={t('brandKits.settings.layout.buttonVariant')}
						name='button.variant'
					/>
					<ColorField control={form.control} label={t('brandKits.settings.layout.buttonTextColor')} name='button.textColor' />
				</div>
			</PageSection>

			<PageSection description={t('brandKits.settings.logo.description')} title={t('brandKits.settings.logo.title')}>
				<div className='flex max-w-xl flex-col gap-4'>
					{logoUrl !== '' && (
						<div className='flex items-center justify-center rounded-md border bg-muted/40 p-4'>
							{/* biome-ignore lint/performance/noImgElement: a user's image from any host, shown as it is. */}
							<img alt='' className='max-h-24 max-w-full object-contain' src={logoUrl} />
						</div>
					)}
					<TextInputField control={form.control} label={t('brandKits.settings.logo.url')} name='logo.url' placeholder='https://' />
					{canEdit && (
						<div className='flex flex-wrap gap-2'>
							<Button onClick={() => setPickingLogo(true)} type='button' variant='outline'>
								<ImageIcon />
								{t('brandKits.settings.logo.pick')}
							</Button>
							{logoUrl !== '' && (
								<Button
									onClick={() => form.setValue('logo', { alt: '', url: '', width: DEFAULT_LOGO_WIDTH }, { shouldDirty: true, shouldValidate: true })}
									type='button'
									variant='ghost'
								>
									<XIcon />
									{t('brandKits.settings.logo.remove')}
								</Button>
							)}
						</div>
					)}
					<div className='grid gap-4 sm:grid-cols-2'>
						<TextInputField control={form.control} label={t('brandKits.settings.logo.alt')} name='logo.alt' />
						<NumberField control={form.control} label={t('brandKits.settings.logo.width')} max={MAX_LOGO_WIDTH} min={MIN_LOGO_WIDTH} name='logo.width' unit='px' />
					</div>
				</div>
				<AssetPickerDialog
					onOpenChange={setPickingLogo}
					onPick={url => form.setValue('logo.url', url, { shouldDirty: true, shouldValidate: true })}
					open={pickingLogo}
					workspaceId={workspaceId}
				/>
			</PageSection>

			<PageSection description={t('brandKits.settings.social.description')} title={t('brandKits.settings.social.title')}>
				<div className='flex max-w-xl flex-col gap-3'>
					{socialLinks.fields.length === 0 && <p className='text-sm text-muted-foreground'>{t('brandKits.settings.social.empty')}</p>}
					{socialLinks.fields.map((link, index) => (
						<div className='flex items-start gap-2' key={link.id}>
							<Controller
								control={form.control}
								name={`socialLinks.${index}.network`}
								render={({ field }) => (
									<Select
										disabled={field.disabled}
										items={NETWORK_ITEMS}
										onValueChange={value => {
											const item = NETWORK_ITEMS.find(candidate => candidate.value === value);
											if (item) field.onChange(item.value);
										}}
										value={field.value}
									>
										<SelectTrigger aria-label={t('brandKits.settings.social.network')} className='w-40 shrink-0'>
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
								)}
							/>
							<Controller
								control={form.control}
								name={`socialLinks.${index}.url`}
								render={({ field, fieldState }) => (
									<Field className='flex-1' data-invalid={fieldState.invalid}>
										<Input {...field} aria-invalid={fieldState.invalid} aria-label={t('brandKits.settings.social.url')} placeholder='https://' />
										{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
									</Field>
								)}
							/>
							{canEdit && (
								<Button
									aria-label={t('brandKits.settings.social.remove', { name: SOCIAL_NETWORKS[link.network] })}
									onClick={() => socialLinks.remove(index)}
									size='icon'
									type='button'
									variant='ghost'
								>
									<Trash2Icon />
								</Button>
							)}
						</div>
					))}
					{canEdit && (
						<div>
							<Button disabled={socialLinks.fields.length >= MAX_SOCIAL_LINKS} onClick={() => socialLinks.append({ network: 'instagram', url: '' })} type='button' variant='outline'>
								<PlusIcon />
								{t('brandKits.settings.social.add')}
							</Button>
						</div>
					)}
				</div>
			</PageSection>

			<PageSection description={t('brandKits.settings.legal.description')} title={t('brandKits.settings.legal.title')}>
				<div className='flex max-w-xl flex-col gap-4'>
					<TextInputField control={form.control} label={t('brandKits.settings.legal.privacyPolicyUrl')} name='legal.privacyPolicyUrl' placeholder='https://' />
					<TextInputField control={form.control} label={t('brandKits.settings.legal.termsUrl')} name='legal.termsUrl' placeholder='https://' />
					<TextInputField
						control={form.control}
						description={t('brandKits.settings.legal.unsubscribeDescription', { example: '{{unsubscribe_url}}, *|UNSUB|*' })}
						label={t('brandKits.settings.legal.unsubscribeUrl')}
						name='legal.unsubscribeUrl'
						placeholder='{{unsubscribe_url}}'
					/>
				</div>
			</PageSection>

			<PageSection description={t('brandKits.settings.voice.description')} title={t('brandKits.settings.voice.title')}>
				<div className='flex max-w-xl flex-col gap-4'>
					<TextInputField control={form.control} label={t('brandKits.settings.voice.language')} name='voice.language' placeholder={t('brandKits.settings.voice.languagePlaceholder')} />
					<TextInputField control={form.control} label={t('brandKits.settings.voice.tone')} multiline name='voice.tone' placeholder={t('brandKits.settings.voice.tonePlaceholder')} />
				</div>
			</PageSection>

			{canEdit && (
				<div className='flex justify-end gap-2 border-t pt-6'>
					<Button disabled={isSubmitting || !isDirty} onClick={() => form.reset(values)} type='button' variant='ghost'>
						{t('brandKits.settings.discard')}
					</Button>
					<Button disabled={isSubmitting || !isDirty} type='submit'>
						{isSubmitting && <Spinner data-icon='inline-start' />}
						{t('brandKits.settings.save')}
					</Button>
				</div>
			)}
		</form>
	);
}
