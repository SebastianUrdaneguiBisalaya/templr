/**
 * The platform templates the code knows: their keys and the variables each
 * one is rendered with. A stored template may use any of its variables as
 * `{{variable}}` placeholders, in the subject and in the document.
 *
 * @module
 */

import type { PLATFORM_TEMPLATE_CATEGORIES } from '@templr/database/schema';

/** A group of platform templates. */
export type PlatformTemplateCategory = (typeof PLATFORM_TEMPLATE_CATEGORIES)[number];

/** What the code knows about one platform template. */
export interface PlatformTemplateDefinition {
	readonly category: PlatformTemplateCategory;
	/** The variables the template is rendered with. */
	readonly variables: readonly string[];
}

/** Every platform template by key. */
export const PLATFORM_TEMPLATES = {
	/** A one-time code to change the account's email. */
	'auth.otp.change-email': { category: 'auth', variables: ['code'] },
	/** A one-time code to verify the account's email. */
	'auth.otp.email-verification': { category: 'auth', variables: ['code'] },
	/** A one-time code to reset the account. */
	'auth.otp.forget-password': { category: 'auth', variables: ['code'] },
	/** A one-time code to sign in. */
	'auth.otp.sign-in': { category: 'auth', variables: ['code'] },
	/** A workspace invitation. `expires_at` is a UTC date. */
	'auth.invitation': { category: 'auth', variables: ['inviter_name', 'workspace_name', 'role', 'url', 'expires_at'] },
	/** A new sign-in to the account. `time` is a UTC date; `ip_address` and `device` are empty when unknown. */
	'auth.sign-in-notification': { category: 'auth', variables: ['name', 'time', 'ip_address', 'device'] },
	/** The welcome email of a new account. */
	'auth.welcome': { category: 'auth', variables: ['name'] },
	/**
	 * The receipt of an approved subscription payment, with Mercado Pago's data.
	 * `date` is a UTC date; `amount` has two decimals; `card_brand`, e.g. `visa`,
	 * and `card_last_four` are empty when unknown.
	 */
	'billing.receipt': {
		category: 'billing',
		variables: ['payment_id', 'date', 'amount', 'currency', 'plan', 'billing_period', 'card_brand', 'card_last_four', 'payer_email'],
	},
} as const satisfies Readonly<Record<string, PlatformTemplateDefinition>>;

/** The key of a platform template, e.g. `auth.welcome`. */
export type PlatformTemplateKey = keyof typeof PLATFORM_TEMPLATES;

/** The values a platform template is rendered with: one text per variable. */
export type PlatformTemplateValues<K extends PlatformTemplateKey> = { readonly [V in (typeof PLATFORM_TEMPLATES)[K]['variables'][number]]: string };
