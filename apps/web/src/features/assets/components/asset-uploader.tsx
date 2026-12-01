'use client';

import { IMAGE_TYPES, type ImageContentType, MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from '@templr/ui/components/attachment';
import { Button } from '@templr/ui/components/button';
import { Progress } from '@templr/ui/components/progress';
import { createUploader, type Upload, type Uploader } from '@upflowi/core';
import { createXhrTransport } from '@upflowi/transport-xhr';
import { UploadIcon, XIcon } from 'lucide-react';
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { confirmAssetUploadAction, createAssetUploadAction } from '@/lib/assets/actions';

/** The image types the bucket accepts, for the file picker. */
const ACCEPT = Object.keys(IMAGE_TYPES).join(',');

/** The largest image, in MiB, for messages. */
const MAX_MIB = MAX_ASSET_BYTES / 1024 / 1024;

/** How long a finished upload stays in the list; the gallery already shows the image. */
const DONE_VISIBLE_MS = 3000;

/** Uploads that run at the same time. */
const CONCURRENCY = 3;

function isImageType(type: string): type is ImageContentType {
	return Object.hasOwn(IMAGE_TYPES, type);
}

/** An image being uploaded, as the list shows it. */
interface UploadItem {
	/** Why it failed, when `state` is `error`. */
	readonly error?: string;
	/** A local id, stable for the item's whole life. */
	readonly id: string;
	readonly name: string;
	readonly percent: number;
	/** A local preview of the file (`blob:` URL). */
	readonly preview: string;
	readonly state: 'done' | 'error' | 'processing' | 'uploading';
}

interface AssetUploaderProps {
	/** The page heading, shown next to the "Upload images" button. */
	readonly children: ReactNode;
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * "Upload images" button and the list of uploads in progress. Each image goes
 * straight to the bucket with `@upflowi/core` and `@upflowi/transport-xhr`,
 * using the presigned POST of the backend (whose policy makes the bucket
 * reject wrong types and sizes), then is confirmed so it appears in the
 * gallery. Each upload shows its progress and can be cancelled.
 */
export function AssetUploader({ children, workspaceId }: AssetUploaderProps) {
	const { t } = useTranslation();
	const input = useRef<HTMLInputElement>(null);
	const uploader = useRef<Uploader | null>(null);
	const uploads = useRef(new Map<string, Upload>());
	// Items removed before their upload started, so it never starts.
	const removed = useRef(new Set<string>());
	const [items, setItems] = useState<readonly UploadItem[]>([]);

	const update = (id: string, change: Partial<UploadItem>) => setItems(current => current.map(item => (item.id === id ? { ...item, ...change } : item)));

	function remove(id: string) {
		removed.current.add(id);
		uploads.current.get(id)?.cancel();
		uploads.current.delete(id);
		setItems(current => {
			const item = current.find(entry => entry.id === id);
			if (item) URL.revokeObjectURL(item.preview);
			return current.filter(entry => entry.id !== id);
		});
	}

	function fail(id: string, error: string) {
		uploads.current.delete(id);
		update(id, { error, state: 'error' });
	}

	async function upload(id: string, file: File, contentType: ImageContentType) {
		const created = await createAssetUploadAction(workspaceId, { contentType, sizeBytes: file.size });
		if (!created.ok) return fail(id, t('assets.upload.failed'));
		if (removed.current.has(id)) return;

		uploader.current ??= createUploader({ concurrency: CONCURRENCY, transport: createXhrTransport() });
		const handle = uploader.current.add({
			options: { fields: created.data.upload.fields, url: created.data.upload.url },
			// The asset id is unique, so it also identifies the upload.
			source: { fileId: created.data.assetId, read: async () => file, size: file.size },
		});
		uploads.current.set(id, handle);
		handle.on('progress', progress => update(id, { percent: progress.percent }));
		handle.on('failed', () => fail(id, t('assets.upload.failed')));
		handle.on('completed', async () => {
			uploads.current.delete(id);
			update(id, { percent: 100, state: 'processing' });
			const confirmed = await confirmAssetUploadAction(workspaceId, created.data.assetId);
			if (!confirmed.ok) return fail(id, t('assets.upload.failed'));
			update(id, { state: 'done' });
			setTimeout(() => remove(id), DONE_VISIBLE_MS);
		});
		uploader.current.start();
	}

	function onChange(event: ChangeEvent<HTMLInputElement>) {
		const files = [...(event.target.files ?? [])];
		// Reset so picking the same files again starts new uploads.
		event.target.value = '';
		for (const file of files) {
			const id = crypto.randomUUID();
			const item: UploadItem = { id, name: file.name, percent: 0, preview: URL.createObjectURL(file), state: 'uploading' };
			if (!isImageType(file.type)) {
				setItems(current => [...current, { ...item, error: t('assets.upload.invalidType'), state: 'error' }]);
				continue;
			}
			if (file.size > MAX_ASSET_BYTES) {
				setItems(current => [...current, { ...item, error: t('assets.upload.tooLarge', { max: MAX_MIB }), state: 'error' }]);
				continue;
			}
			setItems(current => [...current, item]);
			void upload(id, file, file.type);
		}
	}

	// Leaving the page cancels the uploads in progress.
	useEffect(() => () => uploader.current?.cancel(), []);

	function description(item: UploadItem): string {
		switch (item.state) {
			case 'uploading':
				return t('assets.upload.progress', { percent: Math.round(item.percent) });
			case 'processing':
				return t('assets.upload.processing');
			case 'done':
				return t('assets.upload.done');
			case 'error':
				return item.error ?? t('assets.upload.failed');
		}
	}

	return (
		<div className='flex flex-col gap-4'>
			<div className='flex items-center justify-between gap-4'>
				{children}
				<Button onClick={() => input.current?.click()}>
					<UploadIcon />
					{t('assets.upload.action')}
				</Button>
				<input accept={ACCEPT} className='hidden' multiple onChange={onChange} ref={input} type='file' />
			</div>
			{items.length > 0 && (
				<AttachmentGroup aria-label={t('assets.upload.list')}>
					{items.map(item => (
						<Attachment className='w-64' key={item.id} state={item.state}>
							<AttachmentMedia variant='image'>
								{/* A local `blob:` preview of the file being uploaded. */}
								{/* biome-ignore lint/performance/noImgElement: next/image cannot load blob: URLs. */}
								<img alt='' src={item.preview} />
							</AttachmentMedia>
							<AttachmentContent>
								<AttachmentTitle>{item.name}</AttachmentTitle>
								<AttachmentDescription>{description(item)}</AttachmentDescription>
								{item.state === 'uploading' && <Progress aria-label={item.name} className='mt-1.5' value={item.percent} />}
							</AttachmentContent>
							{item.state !== 'processing' && (
								<AttachmentActions>
									<AttachmentAction aria-label={item.state === 'uploading' ? t('assets.upload.cancel') : t('assets.upload.dismiss')} onClick={() => remove(item.id)}>
										<XIcon />
									</AttachmentAction>
								</AttachmentActions>
							)}
						</Attachment>
					))}
				</AttachmentGroup>
			)}
		</div>
	);
}
