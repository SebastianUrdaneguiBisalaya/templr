'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { workspaceRoleSchema } from '@templr/auth/workspaces/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { UserPlusIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { inviteMemberAction } from '@/lib/workspaces/actions';
import { type InviteMemberValues, inviteMemberSchema } from '../schemas';

/** The role preselected in the form: read and write, without managing the workspace. */
const DEFAULT_ROLE = 'editor';

interface InviteMemberDialogProps {
	/** Whether the user may invite owners: only owners can. */
	readonly canInviteOwners: boolean;
	/** The active workspace. */
	readonly workspaceId: string;
}

/** "Invite" button and its dialog: invites someone by email with a role; the invitation email is sent and the list refreshes. */
export function InviteMemberDialog({ canInviteOwners, workspaceId }: InviteMemberDialogProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const schema = useMemo(() => inviteMemberSchema(t), [t]);
	const form = useForm<InviteMemberValues>({ defaultValues: { email: '', role: DEFAULT_ROLE }, resolver: zodResolver(schema) });
	const roles = useMemo(() => workspaceRoleSchema.options.filter(role => canInviteOwners || role !== 'owner').map(role => ({ label: t(`roles.${role}`), value: role })), [canInviteOwners, t]);

	async function onSubmit(values: InviteMemberValues) {
		const invited = await inviteMemberAction(workspaceId, values);
		if (!invited.ok) {
			toast.add({ title: invited.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('members.invite.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('members.invite.done', { email: invited.data.email }), type: 'success' });
		form.reset();
		setOpen(false);
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<UserPlusIcon />
				{t('members.invite.action')}
			</Button>
			<Dialog onOpenChange={setOpen} open={open}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{t('members.invite.title')}</DialogTitle>
						<DialogDescription>{t('members.invite.description')}</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
						<FieldGroup>
							<TextField
								autoComplete='off'
								control={form.control}
								label={t('members.invite.email')}
								name='email'
								placeholder={t('members.invite.emailPlaceholder')}
								required
								type='email'
							/>
							<Controller
								control={form.control}
								name='role'
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor='invite-role'>{t('members.invite.role')}</FieldLabel>
										<Select items={roles} onValueChange={value => value && field.onChange(value)} value={field.value}>
											<SelectTrigger className='w-full capitalize' id='invite-role'>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{roles.map(role => (
													<SelectItem className='capitalize' key={role.value} value={role.value}>
														{role.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
									</Field>
								)}
							/>
							<DialogFooter>
								<Button disabled={form.formState.isSubmitting} type='submit'>
									{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
									{t('members.invite.submit')}
								</Button>
							</DialogFooter>
						</FieldGroup>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
