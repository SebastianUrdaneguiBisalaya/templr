'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CardNumber, createCardToken, ExpirationDate, getIdentificationTypes, getPaymentMethods, initMercadoPago, SecurityCode } from '@mercadopago/sdk-react';
import type { PlansByPeriod } from '@templr/billing';
import { BILLING_PERIODS, type BillingPeriod } from '@templr/billing/tiers/schemas';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { Alert, AlertDescription, AlertTitle } from '@templr/ui/components/alert';
import { Button } from '@templr/ui/components/button';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldTitle } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { RadioGroup, RadioGroupItem } from '@templr/ui/components/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Skeleton } from '@templr/ui/components/skeleton';
import { Spinner } from '@templr/ui/components/spinner';
import { Tabs, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import { toast } from '@templr/ui/components/toast';
import { cn } from '@templr/ui/lib/utils';
import { CircleAlertIcon, LockIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { subscribeAction } from '@/lib/billing/actions';
import { useCurrentUser } from '@/lib/current-user';
import { formatMoney, periodLabel } from '../format';
import { SUBSCRIPTION_PATH } from '../paths';
import { type CheckoutValues, checkoutSchema } from '../schemas';
import { CardBrandIcon } from './card-brand-icon';
import { ReceiptPreview } from './receipt-preview';

/** The secure fields of Mercado Pago. */
type SecureFieldName = 'cardNumber' | 'expirationDate' | 'securityCode';

/** The state of a secure field, reported by its events. */
interface SecureFieldState {
	readonly focused: boolean;
	readonly invalid: boolean;
}

/** A document type accepted by Mercado Pago for the seller's country (Peru: DNI, CE, RUC…). */
interface DocumentType {
	readonly id: string;
	readonly name: string;
}

/** What the checkout shows after submitting. */
type CheckoutOutcome = 'alreadySubscribed' | 'failed' | 'invalidCard' | 'rejected';

/** The style of the inputs inside Mercado Pago's iframes, which cannot read the page CSS. */
interface SecureFieldStyle {
	readonly color: string;
	readonly fontFamily: string;
	readonly fontSize: string;
	readonly placeholderColor: string;
}

/** The card brand Mercado Pago detected from the first digits of the card number. */
interface CardBrand {
	/** Mercado Pago's payment method id, e.g. `visa` or `debmaster`. */
	readonly id: string;
	readonly name: string;
}

/** The id of Mercado Pago's catch-all document type, named in Spanish. */
const OTHER_DOCUMENT_TYPE = 'Otro';

const SECURE_FIELDS: readonly SecureFieldName[] = ['cardNumber', 'expirationDate', 'securityCode'];
const IDLE_FIELD: SecureFieldState = { focused: false, invalid: false };

/** Monospaced system fonts: the iframes cannot load the app fonts. */
const SECURE_FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** Converts any CSS color (e.g. `oklch(…)`) to `rgba(…)`, which the iframes understand. */
function toRgba(color: string): string {
	const context = document.createElement('canvas').getContext('2d');
	if (!context) return color;
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	const [r = 0, g = 0, b = 0, a = 255] = context.getImageData(0, 0, 1, 1).data;
	return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;
}

interface CheckoutProps {
	/** The monthly and annual plans offered, one per tier, in page order; at least one in all. */
	readonly plansByPeriod: PlansByPeriod;
	/** Mercado Pago's public key, used by the browser to tokenize the card. */
	readonly publicKey: string;
}

/** A numbered section of the form: `01 Plan`. */
function Step({ children, index, title }: { readonly children: ReactNode; readonly index: number; readonly title: string }) {
	return (
		<section className='flex flex-col gap-4'>
			<h2 className='flex items-center gap-3 text-sm font-medium'>
				<span className='font-mono text-xs text-muted-foreground tabular-nums'>{String(index).padStart(2, '0')}</span>
				{title}
				<span aria-hidden className='h-px flex-1 bg-border' />
			</h2>
			{children}
		</section>
	);
}

/** The frame of a secure field: looks like an input, while Mercado Pago's iframe holds the value. */
function SecureFieldFrame({
	adornment,
	children,
	label,
	state,
}: {
	/** Shown at the end of the field, e.g. the card brand. */
	readonly adornment?: ReactNode;
	readonly children: ReactNode;
	readonly label: string;
	readonly state: SecureFieldState;
}) {
	return (
		<Field data-invalid={state.invalid}>
			<FieldLabel>{label}</FieldLabel>
			<div
				className={cn(
					'flex h-9 w-full items-center gap-2 rounded-md border border-input px-2.5 shadow-xs transition-[color,box-shadow] dark:bg-input/30 [&>div]:h-full [&>div]:min-w-0 [&>div]:flex-1 [&_iframe]:h-full [&_iframe]:w-full',
					state.focused && 'border-ring ring-3 ring-ring/50',
					state.invalid && 'border-destructive ring-destructive/20 dark:border-destructive/50'
				)}
			>
				{children}
				{adornment}
			</div>
		</Field>
	);
}

/**
 * The checkout: plan, payer and card on the left, a live receipt preview on
 * the right (stacked on small screens). The card number, expiration and
 * security code are Mercado Pago's secure fields: they are tokenized in the
 * browser and only the card token is sent to Templr.
 */
export function Checkout({ plansByPeriod, publicKey }: CheckoutProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const user = useCurrentUser();
	const router = useRouter();
	const { resolvedTheme } = useTheme();
	const probe = useRef<HTMLSpanElement>(null);
	const [sdk, setSdk] = useState<'failed' | 'loading' | 'ready'>('loading');
	const [documentTypes, setDocumentTypes] = useState<readonly DocumentType[]>([]);
	const [fieldStyle, setFieldStyle] = useState<SecureFieldStyle | null>(null);
	const [fields, setFields] = useState<Readonly<Record<SecureFieldName, SecureFieldState>>>({ cardNumber: IDLE_FIELD, expirationDate: IDLE_FIELD, securityCode: IDLE_FIELD });
	const [cardBrand, setCardBrand] = useState<CardBrand | null>(null);
	const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);
	const [period, setPeriod] = useState<BillingPeriod>(plansByPeriod.monthly.length > 0 ? 'monthly' : 'annual');
	const plans = plansByPeriod[period];

	const schema = useMemo(() => checkoutSchema(t), [t]);
	const form = useForm<CheckoutValues>({
		defaultValues: { cardholderName: '', documentNumber: '', documentType: '', payerEmail: user.email, planId: plans[0]?.id ?? '' },
		resolver: zodResolver(schema),
	});
	const values = form.watch();
	const plan = plans.find(candidate => candidate.id === values.planId);

	/** Shows the plans of another period, keeping the same tier selected when it is sold in that period. */
	function changePeriod(value: string) {
		const next = BILLING_PERIODS.find(candidate => candidate === value);
		if (!next || next === period) return;
		const offered = plansByPeriod[next];
		const sameTier = plan?.tierId ? offered.find(candidate => candidate.tierId === plan.tierId) : undefined;
		setPeriod(next);
		form.setValue('planId', (sameTier ?? offered[0])?.id ?? '', { shouldValidate: form.formState.isSubmitted });
	}
	// Mercado Pago names Peru's document types by their acronyms (DNI, C.E, RUC), except "Otro", which is translated.
	const documentItems = useMemo(
		() => documentTypes.map(type => ({ label: type.id === OTHER_DOCUMENT_TYPE ? t('billing.checkout.documentTypeOther') : type.name, value: type.id })),
		[documentTypes, t]
	);
	const documentTypeName = documentItems.find(item => item.value === values.documentType)?.label ?? '';

	// Mercado Pago's code only runs in the browser: load it once mounted.
	useEffect(() => {
		initMercadoPago(publicKey, { locale: locale === 'es' ? 'es-PE' : 'en-US' });
		let active = true;
		getIdentificationTypes()
			.then(types => {
				if (!active) return;
				if (!types || types.length === 0) {
					setSdk('failed');
					return;
				}
				setDocumentTypes(types.map(({ id, name }) => ({ id, name })));
				setSdk('ready');
			})
			.catch(() => active && setSdk('failed'));
		return () => {
			active = false;
		};
	}, [locale, publicKey]);

	// The iframes cannot read the theme: pass them its colors, again when the theme changes.
	useEffect(() => {
		if (!probe.current || !resolvedTheme) return;
		const foreground = getComputedStyle(probe.current).color;
		const muted = getComputedStyle(probe.current).getPropertyValue('--muted-foreground').trim();
		setFieldStyle({ color: toRgba(foreground), fontFamily: SECURE_FONT, fontSize: '14px', placeholderColor: toRgba(muted || foreground) });
	}, [resolvedTheme]);

	/**
	 * The props of each secure field, built once per field style. The SDK
	 * mounts the iframe again whenever any prop changes identity, callbacks
	 * included, so new functions on every render would reset the field on focus.
	 */
	const secureProps = useMemo(() => {
		const mark = (name: SecureFieldName, change: Partial<SecureFieldState>) => {
			setFields(current => ({ ...current, [name]: { ...current[name], ...change } }));
		};
		const propsOf = (name: SecureFieldName) => ({
			onBlur: () => mark(name, { focused: false }),
			onFocus: () => mark(name, { focused: true }),
			onValidityChange: ({ errorMessages }: { readonly errorMessages: readonly { readonly message: string }[] }) => mark(name, { invalid: errorMessages.length > 0 }),
			style: fieldStyle ?? undefined,
		});
		return {
			cardNumber: {
				...propsOf('cardNumber'),
				/** Shows the card brand in the receipt once the first digits identify it. */
				onBinChange: ({ bin }: { readonly bin?: string }) => {
					if (!bin) {
						setCardBrand(null);
						return;
					}
					getPaymentMethods({ bin })
						.then(methods => {
							const method = methods?.results[0];
							setCardBrand(method ? { id: method.id, name: method.name } : null);
						})
						.catch(() => setCardBrand(null));
				},
			},
			expirationDate: propsOf('expirationDate'),
			securityCode: propsOf('securityCode'),
		};
	}, [fieldStyle]);

	async function onSubmit({ cardholderName, documentNumber, documentType, payerEmail, planId }: CheckoutValues) {
		setOutcome(null);
		if (SECURE_FIELDS.some(name => fields[name].invalid)) {
			setOutcome('invalidCard');
			return;
		}
		// A new token every attempt: Mercado Pago tokens are single-use.
		const token = await createCardToken({ cardholderName, identificationNumber: documentNumber, identificationType: documentType }).catch(() => undefined);
		if (!token?.id) {
			setOutcome('invalidCard');
			return;
		}

		const subscribed = await subscribeAction({ cardTokenId: token.id, payerEmail, planId });
		if (subscribed.ok) {
			// Billing in the dashboard shows the new subscription and its payments.
			const approved = subscribed.data.status === 'authorized';
			toast.add({
				description: t(approved ? 'billing.result.approved.description' : 'billing.result.pending.description'),
				title: t(approved ? 'billing.result.approved.title' : 'billing.result.pending.title'),
				type: approved ? 'success' : 'info',
			});
			router.push(SUBSCRIPTION_PATH);
			return;
		}
		const code = subscribed.error.code;
		setOutcome(code === 'payment_rejected' ? 'rejected' : code === 'already_subscribed' ? 'alreadySubscribed' : 'failed');
	}

	const submitting = form.formState.isSubmitting;

	return (
		<div className='grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]'>
			<span aria-hidden className='hidden text-foreground' ref={probe} />
			<form className='flex flex-col gap-8' noValidate onSubmit={form.handleSubmit(onSubmit)}>
				<Step index={1} title={t('billing.checkout.plan')}>
					<Tabs onValueChange={value => typeof value === 'string' && changePeriod(value)} value={period}>
						<TabsList>
							{BILLING_PERIODS.map(option => (
								<TabsTrigger disabled={plansByPeriod[option].length === 0} key={option} value={option}>
									{t(`billing.checkout.period.${option}`)}
								</TabsTrigger>
							))}
						</TabsList>
					</Tabs>
					<Controller
						control={form.control}
						name='planId'
						render={({ field }) => (
							<RadioGroup onValueChange={value => typeof value === 'string' && field.onChange(value)} value={field.value}>
								{plans.map(option => (
									<FieldLabel htmlFor={`plan-${option.id}`} key={option.id}>
										<Field orientation='horizontal'>
											<RadioGroupItem id={`plan-${option.id}`} value={option.id} />
											<FieldContent>
												<FieldTitle>{option.name}</FieldTitle>
												{option.description ? <FieldDescription>{option.description}</FieldDescription> : null}
											</FieldContent>
											<span className='font-mono text-sm tabular-nums'>
												{t('billing.perPeriod', { amount: formatMoney(locale, option.amount, option.currency), period: periodLabel(t, option) })}
											</span>
										</Field>
									</FieldLabel>
								))}
							</RadioGroup>
						)}
					/>
				</Step>

				<Step index={2} title={t('billing.checkout.payer')}>
					<FieldGroup>
						<Controller
							control={form.control}
							name='payerEmail'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor='payer-email'>{t('billing.checkout.email')}</FieldLabel>
									<Input {...field} aria-invalid={fieldState.invalid} autoComplete='email' id='payer-email' required type='email' />
									<FieldDescription>{t('billing.checkout.emailHint')}</FieldDescription>
									{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
								</Field>
							)}
						/>
						<div className='grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]'>
							<Controller
								control={form.control}
								name='documentType'
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor='document-type'>{t('billing.checkout.documentType')}</FieldLabel>
										<Select disabled={sdk !== 'ready'} items={documentItems} onValueChange={value => value && field.onChange(value)} value={field.value || null}>
											<SelectTrigger aria-invalid={fieldState.invalid} className='w-full' id='document-type'>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{documentItems.map(item => (
													<SelectItem key={item.value} value={item.value}>
														{item.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
									</Field>
								)}
							/>
							<TextField control={form.control} label={t('billing.checkout.documentNumber')} name='documentNumber' required />
						</div>
					</FieldGroup>
				</Step>

				<Step index={3} title={t('billing.checkout.card')}>
					{sdk === 'failed' ? (
						<Alert variant='destructive'>
							<CircleAlertIcon />
							<AlertDescription>{t('billing.checkout.loadFailed')}</AlertDescription>
						</Alert>
					) : (
						<FieldGroup>
							<TextField
								autoComplete='cc-name'
								control={form.control}
								label={t('billing.checkout.cardholderName')}
								name='cardholderName'
								placeholder={t('billing.checkout.cardholderNamePlaceholder')}
								required
							/>
							{sdk === 'ready' && fieldStyle ? (
								// Remounted on theme changes, so the iframes get the new colors.
								<div className='flex flex-col gap-4' key={resolvedTheme}>
									<SecureFieldFrame
										adornment={cardBrand ? <CardBrandIcon className='size-5 shrink-0 text-muted-foreground' name={cardBrand.name} paymentMethodId={cardBrand.id} /> : null}
										label={t('billing.checkout.cardNumber')}
										state={fields.cardNumber}
									>
										<CardNumber {...secureProps.cardNumber} placeholder='0000 0000 0000 0000' />
									</SecureFieldFrame>
									<div className='grid grid-cols-2 gap-4'>
										<SecureFieldFrame label={t('billing.checkout.expirationDate')} state={fields.expirationDate}>
											<ExpirationDate {...secureProps.expirationDate} mode='short' placeholder='MM/YY' />
										</SecureFieldFrame>
										<SecureFieldFrame label={t('billing.checkout.securityCode')} state={fields.securityCode}>
											<SecurityCode {...secureProps.securityCode} placeholder='123' />
										</SecureFieldFrame>
									</div>
								</div>
							) : (
								<div aria-label={t('billing.checkout.loading')} className='flex flex-col gap-4' role='status'>
									<Skeleton className='h-14 w-full' />
									<div className='grid grid-cols-2 gap-4'>
										<Skeleton className='h-14 w-full' />
										<Skeleton className='h-14 w-full' />
									</div>
								</div>
							)}
							<p className='flex items-center gap-2 text-xs text-muted-foreground'>
								<LockIcon className='size-3.5' />
								{t('billing.checkout.secure')}
							</p>
						</FieldGroup>
					)}
				</Step>

				{outcome && (
					<Alert variant='destructive'>
						<CircleAlertIcon />
						{outcome === 'invalidCard' ? (
							<AlertDescription>{t('billing.checkout.invalidCard')}</AlertDescription>
						) : (
							<>
								<AlertTitle>{t(`billing.result.${outcome}.title`)}</AlertTitle>
								<AlertDescription>{t(`billing.result.${outcome}.description`)}</AlertDescription>
							</>
						)}
					</Alert>
				)}

				<Button className='w-full' disabled={submitting || sdk !== 'ready' || !plan} size='lg' type='submit'>
					{submitting && <Spinner data-icon='inline-start' />}
					{t('billing.checkout.submit', { amount: plan ? formatMoney(locale, plan.amount, plan.currency) : '' })}
				</Button>
			</form>

			{/* Sticks below the billing header (sticky, h-14), with some space. */}
			<div className='lg:sticky lg:top-20'>
				<ReceiptPreview
					cardBrand={cardBrand?.name ?? null}
					cardholderName={values.cardholderName}
					document={[documentTypeName, values.documentNumber.trim()].filter(Boolean).join(' ')}
					payerEmail={values.payerEmail}
					plan={plan}
				/>
			</div>
		</div>
	);
}
