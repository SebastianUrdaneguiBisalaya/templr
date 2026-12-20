'use client';

import { MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { useTranslation } from '@templr/i18n/react';
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from '@templr/ui/components/attachment';
import { Progress } from '@templr/ui/components/progress';
import { createToastManager, Toast, ToastContent, ToastPortal, ToastProvider, ToastViewport, toast, useToastManager } from '@templr/ui/components/toast';
import { ItemValidationError, isActiveItem, type UploadItem, type UploadItemState, useUploadActions, useUploadEvents, useUploadItem, useUploads, useWarnBeforeUnload } from '@upflowi/react';
import { XIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ASSET_UPLOAD_REJECTIONS, type UploadContext, type UploadMeta, uploads } from '../uploads';

/** The largest image, in MiB, for messages. */
const MAX_MIB = MAX_ASSET_BYTES / 1024 / 1024;

/** The upload a toast shows. */
interface UploadToastData {
	readonly itemId: string;
}

type Upload = UploadItem<UploadContext, UploadMeta>;

/** The upload toasts, apart from the app's toasts so each can render an attachment. */
const uploadToasts = createToastManager<UploadToastData>();

/** Uploads that have a toast: finished uploads close theirs, cancelled ones are gone. */
function showsToast(item: Upload): boolean {
	return item.state !== 'done' && item.state !== 'cancelled';
}

/** The look of the attachment for each upload state. */
function attachmentState(state: UploadItemState): 'done' | 'error' | 'idle' | 'processing' | 'uploading' {
	switch (state) {
		case 'done':
			return 'done';
		case 'failed':
			return 'error';
		case 'cancelled':
			return 'idle';
		case 'processing':
			return 'processing';
		default:
			return 'uploading';
	}
}

/** A local `blob:` preview of the file, revoked when the toast goes away. */
function usePreview(file: File | null): string | null {
	const [url, setUrl] = useState<string | null>(null);
	useEffect(() => {
		if (!file) return;
		const created = URL.createObjectURL(file);
		setUrl(created);
		return () => URL.revokeObjectURL(created);
	}, [file]);
	return url;
}

/** One upload: its image, name, state and progress, with a button to cancel or dismiss it. */
function UploadToastItem({ itemId }: { readonly itemId: string }) {
	const { t } = useTranslation();
	const item = useUploadItem<UploadContext, UploadMeta>(itemId);
	const { remove } = useUploadActions<UploadContext, UploadMeta>();
	const preview = usePreview(item?.file ?? null);
	if (!item) return null;

	function description(upload: Upload): string {
		switch (upload.state) {
			case 'processing':
				return t('assets.upload.processing');
			case 'done':
				return t('assets.upload.done');
			case 'failed':
				if (upload.error instanceof ItemValidationError) {
					if (upload.error.reason === ASSET_UPLOAD_REJECTIONS.invalidType) return t('assets.upload.invalidType');
					if (upload.error.reason === ASSET_UPLOAD_REJECTIONS.tooLarge) return t('assets.upload.tooLarge', { max: MAX_MIB });
				}
				// `uploads.ts` fails a rejected upload with the error code as its message.
				if (upload.error instanceof Error && upload.error.message === 'quota_exceeded') return t('billing.quotaExceeded');
				return t('assets.upload.failed');
			default:
				return t('assets.upload.progress', { percent: Math.round(upload.percent) });
		}
	}

	return (
		<Attachment className='w-full border-0 bg-transparent' state={attachmentState(item.state)}>
			<AttachmentMedia variant='image'>
				{/* biome-ignore lint/performance/noImgElement: next/image cannot load blob: URLs. */}
				{preview && <img alt='' src={preview} />}
			</AttachmentMedia>
			<AttachmentContent>
				<AttachmentTitle>{item.name}</AttachmentTitle>
				<AttachmentDescription>{description(item)}</AttachmentDescription>
				{isActiveItem(item) && item.state !== 'processing' && <Progress aria-label={item.name} className='mt-1.5' value={item.percent} />}
			</AttachmentContent>
			{item.state !== 'processing' && (
				<AttachmentActions>
					<AttachmentAction aria-label={isActiveItem(item) ? t('assets.upload.cancel') : t('assets.upload.dismiss')} onClick={() => remove(item.id)}>
						<XIcon />
					</AttachmentAction>
				</AttachmentActions>
			)}
		</Attachment>
	);
}

/** Renders the upload toasts of {@link uploadToasts}. */
function UploadToastList() {
	const { toasts } = useToastManager<UploadToastData>();
	return toasts.map(toastItem => (
		<Toast key={toastItem.id} toast={toastItem}>
			<ToastContent className='p-2'>{toastItem.data && <UploadToastItem itemId={toastItem.data.itemId} />}</ToastContent>
		</Toast>
	));
}

/**
 * Keeps one toast per upload: opens it when the upload is added and closes it
 * when the upload finishes or is removed. When every upload settles, the app's
 * toasts say how many images were uploaded, or that the avatar changed, and the
 * page is refreshed to show them. While any upload runs, closing
 * or reloading the tab asks for confirmation, since that stops the uploads.
 */
function UploadToastSync() {
	const { t } = useTranslation();
	const router = useRouter();
	const ids = useUploads<readonly string[], UploadContext, UploadMeta>(snapshot => snapshot.items.filter(showsToast).map(item => item.id));
	const shown = useRef(new Set<string>());
	useWarnBeforeUnload();

	useEffect(() => {
		const next = new Set(ids);
		for (const id of ids) {
			if (shown.current.has(id)) continue;
			uploadToasts.add({
				data: { itemId: id },
				id,
				// Swiping a finished or failed upload away also removes it; a running one keeps going.
				onClose: () => {
					const item = uploads.getSnapshot().items.find(entry => entry.id === id);
					if (item && !isActiveItem(item)) uploads.remove(id);
				},
				timeout: 0,
			});
		}
		for (const id of shown.current) if (!next.has(id)) uploadToasts.close(id);
		shown.current = next;
	}, [ids]);

	useUploadEvents<UploadContext, UploadMeta>({
		onBatchSettled: ({ items }) => {
			const done = items.filter(item => item.state === 'done');
			const images = done.filter(item => item.context.kind === 'asset').length;
			// The confirm action's own refresh does not always reach the open page.
			if (done.length > 0) router.refresh();
			if (images > 0) toast.add({ title: t('assets.upload.uploaded', { count: images }), type: 'success' });
			if (done.some(item => item.context.kind === 'avatar')) toast.add({ title: t('settings.profile.avatarUpdated'), type: 'success' });
		},
	});

	return null;
}

/**
 * The uploads in progress, as stacked toasts at the bottom right, each with
 * its image and progress. Rendered once by the dashboard, inside
 * `UploadProvider`, so they stay while the user navigates.
 */
export function UploadToasts() {
	return (
		<ToastProvider toastManager={uploadToasts}>
			<UploadToastSync />
			<ToastPortal>
				<ToastViewport>
					<UploadToastList />
				</ToastViewport>
			</ToastPortal>
		</ToastProvider>
	);
}
