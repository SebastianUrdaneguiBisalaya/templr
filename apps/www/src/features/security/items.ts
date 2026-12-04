import type { Translation } from '@templr/i18n';

/** A security default of the landing page, as a key of `landing.security.items`. */
export type SecurityItem = keyof Translation['landing']['security']['items'];

/** The security defaults, in the order of the cards; each card is numbered by its position. */
export const SECURITY_ITEMS: readonly SecurityItem[] = ['keys', 'expiry', 'signIn', 'roles', 'isolation', 'history', 'deletes', 'html'];
