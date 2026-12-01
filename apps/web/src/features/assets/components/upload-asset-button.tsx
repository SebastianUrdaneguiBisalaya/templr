'use client';

import { IMAGE_TYPES, type ImageContentType, MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { UploadIcon } from 'lucide-react';
import { type ChangeEvent, useRef, useTransition } from 'react';
import { confirmAssetUploadAction, createAssetUploadAction } from '@/lib/assets/actions';

/** The image types the bucket accepts, for the file picker. */
const ACCEPT = Object.keys(IMAGE_TYPES).join(',');

/** The largest image, in MiB, for messages. */
const MAX_MIB = MAX_ASSET_BYTES / 1024 / 1024;

function isImageType(type: string): type is ImageContentType {
	return Object.hasOwn(IMAGE_TYPES, type);
}

interface UploadAssetButtonProps {
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * "Upload image" button: picks an image, sends it straight to the bucket with
 * a presigned upload, then confirms it so it appears in the gallery.
 */
export function UploadAssetButton({ workspaceId }: UploadAssetButtonProps) {
	const { t } = useTranslation();
	const input = useRef<HTMLInputElement>(null);
	const [pending, startTransition] = useTransition();

	function onChange(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		// Reset so picking the same file again triggers a new upload.
		event.target.value = '';
		if (!file) return;
		if (!isImageType(file.type)) {
			toast.add({ title: t('assets.upload.invalidType'), type: 'error' });
			return;
		}
		if (file.size > MAX_ASSET_BYTES) {
			toast.add({ title: t('assets.upload.tooLarge', { max: MAX_MIB }), type: 'error' });
			return;
		}
		const contentType = file.type;
		startTransition(async () => {
			const created = await createAssetUploadAction(workspaceId, { contentType, sizeBytes: file.size });
			if (!created.ok) {
				toast.add({ title: t('assets.upload.failed'), type: 'error' });
				return;
			}
			const body = new FormData();
			for (const [name, value] of Object.entries(created.data.upload.fields)) body.append(name, value);
			// The bucket reads the file from the last field.
			body.append('file', file);
			const sent = await fetch(created.data.upload.url, { body, method: 'POST' }).catch(() => null);
			if (!sent?.ok) {
				toast.add({ title: t('assets.upload.failed'), type: 'error' });
				return;
			}
			const confirmed = await confirmAssetUploadAction(workspaceId, created.data.assetId);
			if (!confirmed.ok) {
				toast.add({ title: t('assets.upload.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('assets.upload.done'), type: 'success' });
		});
	}

	return (
		<>
			<Button disabled={pending} onClick={() => input.current?.click()}>
				{pending ? <Spinner /> : <UploadIcon />}
				{pending ? t('assets.upload.uploading') : t('assets.upload.action')}
			</Button>
			<input accept={ACCEPT} className='hidden' onChange={onChange} ref={input} type='file' />
		</>
	);
}
