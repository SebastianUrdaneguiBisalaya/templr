/**
 * Paths of the invitation pages, without a locale prefix (the proxy serves
 * them in the user's locale).
 *
 * @module
 */

import { ACCEPT_INVITATION_PATH } from '@templr/auth/invitation';

/**
 * The page that accepts the invitation `id`; the same link the invitation email sends.
 *
 * @param id - The invitation id.
 */
export function invitationPath(id: string): string {
	return `${ACCEPT_INVITATION_PATH}/${encodeURIComponent(id)}`;
}
