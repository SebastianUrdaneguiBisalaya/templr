'use client';

import { IMAGE_TYPES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { useUploadActions } from '@upflowi/react';
import { UploadIcon } from 'lucide-react';
import { type ChangeEvent, useRef } from 'react';
import type { UploadContext, UploadMeta } from '../uploads';

/** The image types the bucket accepts, for the file picker. */
const ACCEPT = Object.keys(IMAGE_TYPES).join(',');

interface AssetUploaderProps {
	/** The folder the images go to; `null` for the root of the gallery. */
	readonly folderId: string | null;
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * The "Upload images" button. The picked images go to the dashboard's uploads
 * (`uploads`), into the current folder, which show their progress as toasts
 * and keep running when the user leaves the page.
 */
export function AssetUploader({ folderId, workspaceId }: AssetUploaderProps) {
	const { t } = useTranslation();
	const input = useRef<HTMLInputElement>(null);
	const { add } = useUploadActions<UploadContext, UploadMeta>();

	function onChange(event: ChangeEvent<HTMLInputElement>) {
		const files = [...(event.target.files ?? [])];
		// Reset so picking the same files again starts new uploads.
		event.target.value = '';
		if (files.length > 0) add(files, { folderId, kind: 'asset', workspaceId });
	}

	return (
		<>
			<Button onClick={() => input.current?.click()}>
				<UploadIcon />
				{t('assets.upload.action')}
			</Button>
			<input accept={ACCEPT} className='hidden' multiple onChange={onChange} ref={input} type='file' />
		</>
	);
}
