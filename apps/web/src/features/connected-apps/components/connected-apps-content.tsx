import { Avatar, AvatarFallback, AvatarImage } from '@templr/ui/components/avatar';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { PlugIcon } from 'lucide-react';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { connectedAppsForRequest } from '@/lib/connected-apps/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { ConnectedAppRowActions } from './connected-app-row-actions';

/**
 * The connected apps page body: the AI apps the user connected to the active
 * workspace with OAuth, their access and when they were approved, each with a
 * "Disconnect" action. Every member sees only their own apps. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function ConnectedAppsContent() {
	const t = await getT();
	const locale = await getLocale();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const apps = await connectedAppsForRequest.list(workspace.id);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('connectedApps.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('connectedApps.description')}</p>
			</div>
			{!apps.ok ? (
				<p className='text-sm text-destructive'>{t('connectedApps.loadFailed')}</p>
			) : apps.data.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<PlugIcon />
						</EmptyMedia>
						<EmptyTitle>{t('connectedApps.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('connectedApps.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('connectedApps.columns.app')}</TableHead>
							<TableHead>{t('connectedApps.columns.access')}</TableHead>
							<TableHead>{t('connectedApps.columns.connected')}</TableHead>
							<TableHead>{t('connectedApps.columns.lastApproved')}</TableHead>
							<TableHead className='w-12'>
								<span className='sr-only'>{t('connectedApps.actions')}</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{apps.data.map(app => {
							const name = app.name ?? t('connectedApps.unnamed');
							return (
								<TableRow key={app.clientId}>
									<TableCell>
										<div className='flex items-center gap-3'>
											<Avatar size='sm'>
												{app.icon && <AvatarImage alt='' src={app.icon} />}
												<AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
											</Avatar>
											<div>
												<p className='font-medium'>{name}</p>
												{app.uri && <p className='text-xs text-muted-foreground'>{hostOf(app.uri)}</p>}
											</div>
										</div>
									</TableCell>
									<TableCell>
										<ToneBadge tone={app.access === 'write' ? 'violet' : app.access === 'read' ? 'blue' : 'gray'}>{t(`connectedApps.access.${app.access ?? 'none'}`)}</ToneBadge>
									</TableCell>
									<TableCell className='text-muted-foreground'>{dates.format(app.connectedAt)}</TableCell>
									<TableCell className='text-muted-foreground'>{dates.format(app.updatedAt)}</TableCell>
									<TableCell>
										<ConnectedAppRowActions appName={name} clientId={app.clientId} workspaceId={workspace.id} />
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			)}
		</div>
	);
}

/** The host of the website an app registered, or the raw value when it is not a URL. */
function hostOf(uri: string): string {
	return URL.canParse(uri) ? new URL(uri).host : uri;
}
