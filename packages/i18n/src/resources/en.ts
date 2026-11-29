/**
 * English translations: the reference resource. Its shape types every key, so
 * `es` must have exactly the same keys.
 *
 * @module
 */

export const en = {
	metadata: {
		description: 'Self-hosted email template editor built on React Email.',
	},
};

/** The shape every locale must match. */
export type Translation = typeof en;
