'use client';

import { IMAGE_TYPES, MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Avatar, AvatarFallback, AvatarImage } from '@templr/ui/components/avatar';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { isActiveItem, useUploadActions, useUploads } from '@upflowi/react';
import { UploadIcon } from 'lucide-react';
import { type ChangeEvent, useRef } from 'react';
import type { UploadContext, UploadMeta } from '@/features/assets/uploads';
import { initialsOf } from '@/features/dashboard/initials';

/** The image types the bucket accepts, for the file picker. */
const ACCEPT = Object.keys(IMAGE_TYPES).join(',');

/** The largest image, in MiB, for the hint. */
const MAX_MIB = MAX_ASSET_BYTES / 1024 / 1024;

interface AvatarFieldProps {
	/** Whether the user may change it: email code accounts only, Google accounts use their Google picture. */
	readonly canChange: boolean;
	readonly email: string;
	readonly image: string | null;
	readonly name: string;
}

/**
 * The user's avatar, with a button to upload a new one. The upload goes to
 * the dashboard's uploads (`uploads`), which show its progress as a toast;
 * once confirmed, the page refreshes with the new image.
 */
export function AvatarField({ canChange, email, image, name }: AvatarFieldProps) {
	const { t } = useTranslation();
	const input = useRef<HTMLInputElement>(null);
	const { add } = useUploadActions<UploadContext, UploadMeta>();
	const uploading = useUploads<boolean, UploadContext, UploadMeta>(snapshot => snapshot.items.some(item => item.context.kind === 'avatar' && isActiveItem(item)));
	const initials = initialsOf(name) || email.charAt(0).toUpperCase();

	function onChange(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		// Reset so picking the same file again starts a new upload.
		event.target.value = '';
		if (file) add([file], { kind: 'avatar' });
	}

	return (
		<div className='flex items-center gap-4'>
			<Avatar className='size-16'>
				{image && <AvatarImage alt={name} src={image} />}
				<AvatarFallback className='text-lg'>{initials}</AvatarFallback>
			</Avatar>
			{canChange ? (
				<div className='flex flex-col items-start gap-1.5'>
					<Button disabled={uploading} onClick={() => input.current?.click()} size='sm' variant='outline'>
						{uploading ? <Spinner data-icon='inline-start' /> : <UploadIcon data-icon='inline-start' />}
						{t('settings.profile.changeAvatar')}
					</Button>
					<p className='text-xs text-muted-foreground'>{t('settings.profile.avatarHint', { max: MAX_MIB })}</p>
					<input accept={ACCEPT} className='hidden' onChange={onChange} ref={input} type='file' />
				</div>
			) : (
				<p className='text-sm text-muted-foreground'>{t('settings.profile.googleAvatar')}</p>
			)}
		</div>
	);
}
