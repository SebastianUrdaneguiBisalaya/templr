'use client';

import { useTranslation } from '@templr/i18n/react';
import { Input } from '@templr/ui/components/input';
import { toast } from '@templr/ui/components/toast';
import { useMemo, useState, useTransition } from 'react';
import { updateTemplateAction } from '@/lib/templates/actions';
import { createTemplateSchema } from '../schemas';

interface TemplateNameProps {
	/** Whether the user can rename the template; otherwise the name is plain text. */
	readonly editable: boolean;
	/** The template's current name. */
	readonly name: string;
	/** The template to rename. */
	readonly templateId: string;
	/** The workspace the template belongs to. */
	readonly workspaceId: string;
}

/**
 * The template's name in the editor breadcrumbs. The breadcrumbs sit outside
 * the authorization provider, so the editor passes `editable`. When editable,
 * a click turns it into an input to rename the template in place: Enter or
 * leaving the input saves, Escape cancels. An invalid name is not saved and shows an error. The page
 * refreshes on success, so every place shows the new name.
 */
export function TemplateName({ editable, name, templateId, workspaceId }: TemplateNameProps) {
	const { t } = useTranslation();
	const [editing, setEditing] = useState(false);
	const [pending, startTransition] = useTransition();
	const schema = useMemo(() => createTemplateSchema(t), [t]);

	if (!editable) return name;

	if (!editing) {
		return (
			<button
				className='max-w-64 cursor-text truncate rounded-sm px-1 -mx-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
				onClick={() => setEditing(true)}
				title={t('templates.rename.label')}
				type='button'
			>
				{name}
			</button>
		);
	}

	function save(value: string) {
		const parsed = schema.safeParse({ name: value });
		if (!parsed.success) {
			toast.add({ title: parsed.error.issues[0]?.message ?? t('templates.rename.failed'), type: 'error' });
			setEditing(false);
			return;
		}
		if (parsed.data.name === name) {
			setEditing(false);
			return;
		}
		startTransition(async () => {
			const renamed = await updateTemplateAction(workspaceId, templateId, { name: parsed.data.name });
			if (!renamed.ok) toast.add({ title: t('templates.rename.failed'), type: 'error' });
			setEditing(false);
		});
	}

	return (
		<Input
			aria-label={t('templates.rename.label')}
			autoFocus
			className='h-7 w-64 text-sm'
			defaultValue={name}
			disabled={pending}
			onBlur={event => save(event.currentTarget.value)}
			onFocus={event => event.currentTarget.select()}
			onKeyDown={event => {
				if (event.key === 'Enter') event.currentTarget.blur();
				if (event.key === 'Escape') {
					event.currentTarget.value = name;
					event.currentTarget.blur();
				}
			}}
		/>
	);
}
