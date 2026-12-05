'use client';

import type { ApiKeyScope, ConsentWorkspace } from '@templr/auth';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from '@templr/ui/components/field';
import { RadioGroup, RadioGroupItem } from '@templr/ui/components/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo, useState, useTransition } from 'react';
import { approveOAuthConsentAction, denyOAuthConsentAction } from '@/lib/connected-apps/actions';

interface ConsentFormProps {
	/** The workspace selected first: the active one when the user belongs to it. */
	readonly defaultWorkspaceId: string;
	/** The signed OAuth query of the page, sent back with the decision. */
	readonly oauthQuery: string;
	/** The user's workspaces with the accesses they can approve in each. */
	readonly workspaces: readonly ConsentWorkspace[];
}

/** The broadest access of a workspace, selected by default: what the app asked for, within the role. */
function broadestAccess(workspace: ConsentWorkspace | undefined): ApiKeyScope | null {
	return workspace?.accesses.at(-1) ?? null;
}

/**
 * Picks the workspace and the access, then allows or denies the app. Either
 * choice returns the browser to the app.
 */
export function ConsentForm({ defaultWorkspaceId, oauthQuery, workspaces }: ConsentFormProps) {
	const { t } = useTranslation();
	const [workspaceId, setWorkspaceId] = useState(defaultWorkspaceId);
	const workspace = workspaces.find(candidate => candidate.id === workspaceId);
	const [access, setAccess] = useState<ApiKeyScope | null>(broadestAccess(workspace));
	const [pending, startTransition] = useTransition();
	const [decision, setDecision] = useState<'approve' | 'deny' | null>(null);
	const items = useMemo(() => workspaces.map(candidate => ({ label: candidate.name, value: candidate.id })), [workspaces]);

	function selectWorkspace(id: string) {
		setWorkspaceId(id);
		setAccess(broadestAccess(workspaces.find(candidate => candidate.id === id)));
	}

	function decide(choice: 'approve' | 'deny') {
		setDecision(choice);
		startTransition(async () => {
			const result = choice === 'approve' && access ? await approveOAuthConsentAction({ access, oauthQuery, workspaceId }) : await denyOAuthConsentAction(oauthQuery);
			if (!result.ok) {
				toast.add({ title: t('oauthConsent.failed'), type: 'error' });
				return;
			}
			// The app's callback may be another site, a loopback port or a custom scheme: leave the app.
			window.location.assign(result.data.url);
		});
	}

	return (
		<FieldGroup>
			<Field>
				<FieldLabel htmlFor='oauth-workspace'>{t('oauthConsent.workspace')}</FieldLabel>
				<Select items={items} onValueChange={value => value && selectWorkspace(value)} value={workspaceId}>
					<SelectTrigger className='w-full' id='oauth-workspace'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{items.map(item => (
							<SelectItem key={item.value} value={item.value}>
								{item.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</Field>
			<FieldSet>
				<FieldLegend variant='label'>{t('oauthConsent.access')}</FieldLegend>
				{workspace && workspace.accesses.length > 0 ? (
					<RadioGroup onValueChange={value => (value === 'read' || value === 'write') && setAccess(value)} value={access}>
						{workspace.accesses.map(option => (
							<FieldLabel htmlFor={`oauth-access-${option}`} key={option}>
								<Field orientation='horizontal'>
									<RadioGroupItem id={`oauth-access-${option}`} value={option} />
									<FieldContent>
										<FieldTitle>{t(`oauthConsent.accessOptions.${option}`)}</FieldTitle>
										<FieldDescription>{t(`oauthConsent.accessOptions.${option}Description`)}</FieldDescription>
									</FieldContent>
								</Field>
							</FieldLabel>
						))}
					</RadioGroup>
				) : (
					<FieldDescription>{t('oauthConsent.noAccess')}</FieldDescription>
				)}
			</FieldSet>
			<div className='grid grid-cols-2 gap-2'>
				<Button disabled={pending} onClick={() => decide('deny')} type='button' variant='outline'>
					{pending && decision === 'deny' && <Spinner data-icon='inline-start' />}
					{t('oauthConsent.deny')}
				</Button>
				<Button disabled={pending || access === null} onClick={() => decide('approve')} type='button'>
					{pending && decision === 'approve' && <Spinner data-icon='inline-start' />}
					{t('oauthConsent.approve')}
				</Button>
			</div>
		</FieldGroup>
	);
}
