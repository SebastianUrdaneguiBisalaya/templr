'use client';

import { Toast, ToastContent, ToastPortal, ToastProvider, ToastTitle, ToastViewport, toast, useToastManager } from '@templr/ui/components/toast';
import { CircleCheckIcon, OctagonXIcon } from 'lucide-react';

/** The toasts that are open, each with the icon of its type. */
function ToastList() {
	const { toasts } = useToastManager();

	return toasts.map(item => (
		<Toast key={item.id} toast={item}>
			<ToastContent>
				{item.type === 'error' ? <OctagonXIcon aria-hidden className='size-4 shrink-0 text-destructive' /> : <CircleCheckIcon aria-hidden className='size-4 shrink-0' />}
				<ToastTitle />
			</ToastContent>
		</Toast>
	));
}

/**
 * The toasts of the landing page. The viewport carries `app-ui` because the
 * portal sits outside the page, where the light tokens of the app do not
 * reach, and a toast is white like the rest of the app mockups.
 */
export function LandingToaster() {
	return (
		<ToastProvider toastManager={toast}>
			<ToastPortal>
				<ToastViewport className='app-ui'>
					<ToastList />
				</ToastViewport>
			</ToastPortal>
		</ToastProvider>
	);
}
