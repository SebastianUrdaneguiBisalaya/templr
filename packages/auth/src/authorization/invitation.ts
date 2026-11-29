/**
 * Link and content of the workspace invitation email. Pure functions: no
 * database or mailer access.
 *
 * @module
 */

/** How long an invitation stays valid: 7 days, in seconds. */
export const INVITATION_EXPIRES_IN_SECONDS = 7 * 24 * 60 * 60;

/** The page where an invited user accepts or rejects an invitation. */
export const ACCEPT_INVITATION_PATH = '/auth/accept-invitation';

/** What the invitation email reports. */
export interface InvitationDetails {
	/** When the invitation expires. */
	readonly expiresAt: Date;
	/** The name of the member who sent it. */
	readonly inviterName: string;
	/** The role the invited user will get. */
	readonly role: string;
	/** The link to accept it, from {@link invitationUrl}. */
	readonly url: string;
	/** The name of the workspace. */
	readonly workspaceName: string;
}

/**
 * The link that opens an invitation.
 *
 * @param baseUrl - The public base URL of the app (`BETTER_AUTH_URL`).
 * @param invitationId - The invitation id.
 */
export function invitationUrl(baseUrl: string, invitationId: string): string {
	return new URL(`${ACCEPT_INVITATION_PATH}/${encodeURIComponent(invitationId)}`, baseUrl).toString();
}

/** The subject of the invitation email. */
export function invitationSubject(details: Pick<InvitationDetails, 'inviterName' | 'workspaceName'>): string {
	return `${details.inviterName} invited you to ${details.workspaceName} on Templr`;
}

/** The plain-text body of the invitation email. */
export function invitationText(details: InvitationDetails): string {
	return [
		'Hi,',
		'',
		`${details.inviterName} invited you to join the ${details.workspaceName} workspace on Templr as ${details.role}.`,
		'',
		`Accept the invitation: ${details.url}`,
		'',
		`The invitation expires on ${details.expiresAt.toUTCString()}. If you were not expecting it, you can ignore this email.`,
	].join('\n');
}
