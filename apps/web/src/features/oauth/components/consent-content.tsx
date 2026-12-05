import { AuthSection } from '@/features/auth/components/auth-section';
import { connectedAppsForRequest } from '@/lib/connected-apps/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { oauthQueryOf } from '../query';
import { ConsentForm } from './consent-form';

interface ConsentContentProps {
	/** The page's search params: the signed OAuth query of the client's request. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The consent page body: the app asking for access and the form to pick the
 * workspace and the access. An expired or tampered link, or a user without
 * workspaces, gets a message instead. It reads the request, so the page
 * renders it inside `<Suspense>`.
 */
export async function ConsentContent({ searchParams }: ConsentContentProps) {
	const t = await getT();
	const oauthQuery = oauthQueryOf(await searchParams);
	const request = await connectedAppsForRequest.consentRequest(oauthQuery);
	if (!request.ok) return <AuthSection description={t('oauthConsent.invalid.description')} title={t('oauthConsent.invalid.title')} />;

	const { client, workspaces } = request.data;
	if (workspaces.length === 0) return <AuthSection description={t('oauthConsent.noWorkspaces.description')} title={t('oauthConsent.noWorkspaces.title')} />;

	const activeId = (await getActiveWorkspace())?.active?.id;
	const defaultWorkspaceId = workspaces.some(workspace => workspace.id === activeId) && activeId ? activeId : (workspaces[0]?.id ?? '');
	const name = client.name ?? t('oauthConsent.unnamed');
	const host = client.uri && URL.canParse(client.uri) ? new URL(client.uri).host : null;

	return (
		<AuthSection description={t('oauthConsent.description')} title={t('oauthConsent.heading', { name })}>
			{host && <p className='-mt-4 text-center text-xs text-muted-foreground'>{t('oauthConsent.from', { host })}</p>}
			<ConsentForm defaultWorkspaceId={defaultWorkspaceId} oauthQuery={oauthQuery} workspaces={workspaces} />
		</AuthSection>
	);
}
