'use client';

import type { RateLimit } from '@templr/auth/api-keys/schemas';
import { useTranslation } from '@templr/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@templr/ui/components/alert-dialog';
import { Button } from '@templr/ui/components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@templr/ui/components/dropdown-menu';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { EllipsisIcon, GaugeIcon, Trash2Icon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useCan } from '@/features/permissions/schema';
import { revokeApiKeyAction } from '@/lib/api-keys/actions';
import { RateLimitDialog } from './rate-limit-dialog';

interface ApiKeyRowActionsProps {
	readonly keyId: string;
	/** The key's name, or a placeholder for unnamed keys. */
	readonly keyName: string;
	readonly rateLimit: RateLimit;
	readonly workspaceId: string;
}

/** The actions of a key row: set its rate limit and revoke it after a confirmation. Only roles that can update or delete keys see them. */
export function ApiKeyRowActions({ keyId, keyName, rateLimit, workspaceId }: ApiKeyRowActionsProps) {
	const { t } = useTranslation();
	const canUpdate = useCan('update', { type: 'apiKey' });
	const canDelete = useCan('delete', { type: 'apiKey' });
	const [dialog, setDialog] = useState<'rateLimit' | 'revoke' | null>(null);
	const [pending, startTransition] = useTransition();

	if (!canUpdate && !canDelete) return null;

	function revoke() {
		startTransition(async () => {
			const revoked = await revokeApiKeyAction(workspaceId, keyId);
			if (!revoked.ok) {
				toast.add({ title: t('apiKeys.revoke.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('apiKeys.revoke.done', { name: keyName }), type: 'success' });
			setDialog(null);
		});
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('apiKeys.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					{canUpdate && (
						<DropdownMenuItem onClick={() => setDialog('rateLimit')}>
							<GaugeIcon />
							{t('apiKeys.rateLimit.action')}
						</DropdownMenuItem>
					)}
					{canUpdate && canDelete && <DropdownMenuSeparator />}
					{canDelete && (
						<DropdownMenuItem onClick={() => setDialog('revoke')} variant='destructive'>
							<Trash2Icon />
							{t('apiKeys.revoke.action')}
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			{canUpdate && (
				<RateLimitDialog
					keyId={keyId}
					keyName={keyName}
					onOpenChange={open => setDialog(open ? 'rateLimit' : null)}
					open={dialog === 'rateLimit'}
					rateLimit={rateLimit}
					workspaceId={workspaceId}
				/>
			)}
			<AlertDialog onOpenChange={open => setDialog(open ? 'revoke' : null)} open={dialog === 'revoke'}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('apiKeys.revoke.title', { name: keyName })}</AlertDialogTitle>
						<AlertDialogDescription>{t('apiKeys.revoke.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('apiKeys.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={revoke} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('apiKeys.revoke.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
