'use client';

import { IMAGE_TYPES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { useUploadActions } from '@upflowi/react';
import { UploadIcon } from 'lucide-react';
import { type ChangeEvent, type ReactNode, useRef } from 'react';
import type { AssetUploadContext, AssetUploadMeta } from '../uploads';

/** The image types the bucket accepts, for the file picker. */
const ACCEPT = Object.keys(IMAGE_TYPES).join(',');

interface AssetUploaderProps {
	/** The page heading, shown next to the "Upload images" button. */
	readonly children: ReactNode;
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * The "Upload images" button. The picked images go to the dashboard's uploads
 * (`assetUploads`), which show their progress as toasts and keep running when
 * the user leaves the page.
 */
export function AssetUploader({ children, workspaceId }: AssetUploaderProps) {
	const { t } = useTranslation();
	const input = useRef<HTMLInputElement>(null);
	const { add } = useUploadActions<AssetUploadContext, AssetUploadMeta>();

	function onChange(event: ChangeEvent<HTMLInputElement>) {
		const files = [...(event.target.files ?? [])];
		// Reset so picking the same files again starts new uploads.
		event.target.value = '';
		if (files.length > 0) add(files, { workspaceId });
	}

	return (
		<div className='flex items-center justify-between gap-4'>
			{children}
			<Button onClick={() => input.current?.click()}>
				<UploadIcon />
				{t('assets.upload.action')}
			</Button>
			<input accept={ACCEPT} className='hidden' multiple onChange={onChange} ref={input} type='file' />
		</div>
	);
}
