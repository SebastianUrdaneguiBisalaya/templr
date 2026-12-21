'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { API_KEY_SCOPES, type ApiKeyGrant } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Alert, AlertDescription } from '@templr/ui/components/alert';
import { Button } from '@templr/ui/components/button';
import { Checkbox } from '@templr/ui/components/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@templr/ui/components/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@templr/ui/components/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { CheckIcon, CopyIcon, PlusIcon, TriangleAlertIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { createApiKeyAction } from '@/lib/api-keys/actions';
import { type CreateApiKeyValues, createApiKeySchema, EXPIRATION_CHOICES, toExpiration } from '../schemas';
import { ExpirationDatePicker } from './expiration-date-picker';

/** The values of a fresh form: read-only keys that expire in 90 days. */
const DEFAULT_VALUES: CreateApiKeyValues = { date: '', expiration: '90', grants: [], name: '', scope: 'read' };

/** How long the copy button shows its check mark. */
const COPIED_MS = 2000;

interface CreateApiKeyDialogProps {
	/** The grants the member may give, e.g. `audit` for owners and admins. */
	readonly grants: readonly ApiKeyGrant[];
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * "New key" button and its dialog: creates a key with a name, a scope, the
 * grants the member may give and an expiration, then shows the key once with a copy button. Only its hash is
 * stored, so it cannot be shown again after the dialog closes.
 */
export function CreateApiKeyDialog({ grants, workspaceId }: CreateApiKeyDialogProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [createdKey, setCreatedKey] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);
	const schema = useMemo(() => createApiKeySchema(t), [t]);
	const form = useForm<CreateApiKeyValues>({ defaultValues: DEFAULT_VALUES, resolver: zodResolver(schema) });
	const expiration = form.watch('expiration');
	const scopes = useMemo(() => API_KEY_SCOPES.map(scope => ({ label: t(`apiKeys.scope.${scope}`), value: scope })), [t]);
	const expirations = useMemo(
		() =>
			EXPIRATION_CHOICES.map(choice => ({
				label: choice === 'date' ? t('apiKeys.form.expirationDate') : choice === 'never' ? t('apiKeys.never') : t('apiKeys.form.expirationDays', { count: Number(choice) }),
				value: choice,
			})),
		[t]
	);

	async function onSubmit({ date, expiration: choice, grants: chosen, name, scope }: CreateApiKeyValues) {
		const created = await createApiKeyAction(workspaceId, { expiration: toExpiration(choice, date), grants: chosen, name, scope });
		if (!created.ok) {
			toast.add({ title: created.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('apiKeys.form.failed'), type: 'error' });
			return;
		}
		setCreatedKey(created.data.key);
	}

	async function copy() {
		if (createdKey === null) return;
		try {
			await navigator.clipboard.writeText(createdKey);
			setCopied(true);
			setTimeout(() => setCopied(false), COPIED_MS);
		} catch {
			toast.add({ title: t('apiKeys.created.copyFailed'), type: 'error' });
		}
	}

	/** Closing forgets the new key: it is never shown again. */
	function onOpenChange(next: boolean) {
		setOpen(next);
		if (next) return;
		setCreatedKey(null);
		setCopied(false);
		form.reset(DEFAULT_VALUES);
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<PlusIcon />
				{t('apiKeys.create')}
			</Button>
			<Dialog onOpenChange={onOpenChange} open={open}>
				<DialogContent className='max-h-[90svh] overflow-y-auto'>
					{createdKey === null ? (
						<>
							<DialogHeader>
								<DialogTitle>{t('apiKeys.form.title')}</DialogTitle>
								<DialogDescription>{t('apiKeys.form.description')}</DialogDescription>
							</DialogHeader>
							<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
								<FieldGroup>
									<TextField control={form.control} label={t('apiKeys.form.name')} name='name' placeholder={t('apiKeys.form.namePlaceholder')} required />
									<Controller
										control={form.control}
										name='scope'
										render={({ field }) => (
											<Field>
												<FieldLabel htmlFor='api-key-scope'>{t('apiKeys.form.scope')}</FieldLabel>
												<Select items={scopes} onValueChange={value => value && field.onChange(value)} value={field.value}>
													<SelectTrigger className='w-full' id='api-key-scope'>
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														{scopes.map(scope => (
															<SelectItem key={scope.value} value={scope.value}>
																{scope.label}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
												<FieldDescription>{t(`apiKeys.scope.${field.value}Description`)}</FieldDescription>
											</Field>
										)}
									/>
									{grants.length > 0 && (
										<Controller
											control={form.control}
											name='grants'
											render={({ field }) => (
												<FieldSet>
													<FieldLegend variant='label'>{t('apiKeys.form.grants')}</FieldLegend>
													{grants.map(grant => (
														<Field key={grant} orientation='horizontal'>
															<Checkbox
																checked={field.value.includes(grant)}
																id={`api-key-grant-${grant}`}
																onCheckedChange={checked => field.onChange(checked ? [...field.value, grant] : field.value.filter(value => value !== grant))}
															/>
															<FieldContent>
																<FieldLabel htmlFor={`api-key-grant-${grant}`}>{t(`apiKeys.grant.${grant}`)}</FieldLabel>
																<FieldDescription>{t(`apiKeys.grant.${grant}Description`)}</FieldDescription>
															</FieldContent>
														</Field>
													))}
												</FieldSet>
											)}
										/>
									)}
									<Controller
										control={form.control}
										name='expiration'
										render={({ field }) => (
											<Field>
												<FieldLabel htmlFor='api-key-expiration'>{t('apiKeys.form.expiration')}</FieldLabel>
												<Select items={expirations} onValueChange={value => value && field.onChange(value)} value={field.value}>
													<SelectTrigger className='w-full' id='api-key-expiration'>
														<SelectValue />
													</SelectTrigger>
													<SelectContent>
														{expirations.map(choice => (
															<SelectItem key={choice.value} value={choice.value}>
																{choice.label}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
												<FieldDescription>{field.value === 'never' ? t('apiKeys.form.neverWarning') : t('apiKeys.form.expirationFixed')}</FieldDescription>
											</Field>
										)}
									/>
									{expiration === 'date' && (
										<Controller
											control={form.control}
											name='date'
											render={({ field, fieldState }) => (
												<Field data-invalid={fieldState.invalid}>
													<FieldLabel htmlFor='api-key-date'>{t('apiKeys.form.date')}</FieldLabel>
													<ExpirationDatePicker id='api-key-date' invalid={fieldState.invalid} onChange={field.onChange} value={field.value} />
													{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
												</Field>
											)}
										/>
									)}
									<DialogFooter>
										<Button disabled={form.formState.isSubmitting} type='submit'>
											{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
											{t('apiKeys.form.submit')}
										</Button>
									</DialogFooter>
								</FieldGroup>
							</form>
						</>
					) : (
						<>
							<DialogHeader>
								<DialogTitle>{t('apiKeys.created.title')}</DialogTitle>
								<DialogDescription>{t('apiKeys.created.description')}</DialogDescription>
							</DialogHeader>
							<InputGroup>
								<InputGroupInput aria-label={t('apiKeys.created.label')} className='font-mono' onFocus={event => event.target.select()} readOnly value={createdKey} />
								<InputGroupAddon align='inline-end'>
									<InputGroupButton aria-label={t('apiKeys.created.copy')} onClick={() => void copy()} size='icon-xs'>
										{copied ? <CheckIcon /> : <CopyIcon />}
									</InputGroupButton>
								</InputGroupAddon>
							</InputGroup>
							<Alert>
								<TriangleAlertIcon />
								<AlertDescription>{t('apiKeys.created.warning')}</AlertDescription>
							</Alert>
							<DialogFooter>
								<Button onClick={() => onOpenChange(false)}>{t('apiKeys.created.done')}</Button>
							</DialogFooter>
						</>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
