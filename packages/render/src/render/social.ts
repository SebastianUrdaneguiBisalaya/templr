/**
 * The social block: icons of social networks linking to the user's
 * profiles. The icons are PNG files (Gmail does not show SVG), generated at
 * build time by `apps/web` under {@link SOCIAL_ICONS_PATH}, served by the
 * instance and, when a bucket is configured, uploaded to it at startup so
 * emails load them from a public URL. Pure, so the editor, the build script and the
 * server share it.
 *
 * @module
 */

import { z } from 'zod';
import type { TemplateDocument, TemplateNode } from './document';

/** The node type of a social block. */
export const SOCIAL_NODE_TYPE = 'social';

/** The networks a social block can link to, with their brand names, in the order the editor offers them. */
export const SOCIAL_NETWORKS = {
	behance: 'Behance',
	bluesky: 'Bluesky',
	discord: 'Discord',
	dribbble: 'Dribbble',
	facebook: 'Facebook',
	github: 'GitHub',
	instagram: 'Instagram',
	linkedin: 'LinkedIn',
	mastodon: 'Mastodon',
	pinterest: 'Pinterest',
	reddit: 'Reddit',
	snapchat: 'Snapchat',
	spotify: 'Spotify',
	telegram: 'Telegram',
	threads: 'Threads',
	tiktok: 'TikTok',
	twitch: 'Twitch',
	whatsapp: 'WhatsApp',
	x: 'X',
	youtube: 'YouTube',
} as const;

/** A network of {@link SOCIAL_NETWORKS}. */
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS;

/** Every network id, in the order of {@link SOCIAL_NETWORKS}. */
export const SOCIAL_NETWORK_IDS = Object.keys(SOCIAL_NETWORKS) as [SocialNetwork, ...SocialNetwork[]]; // `Object.keys` loses the key type; the record is a literal, so the keys are exactly these.

/**
 * The icon sets: the color logos (svgl) or the monochrome icons (Simple
 * Icons) in black, gray or white.
 */
export const SOCIAL_ICON_STYLES = ['color', 'black', 'gray', 'white'] as const;

/** An icon set of {@link SOCIAL_ICON_STYLES}. */
export type SocialIconStyle = (typeof SOCIAL_ICON_STYLES)[number];

/** Where the instance serves the icons: `/social/<style>/<network>.png`. */
export const SOCIAL_ICONS_PATH = '/social';

/** The size, in pixels, the PNG icons are generated at: twice the largest icon, for high-density screens. */
export const SOCIAL_ICON_FILE_SIZE = 128;

/** The smallest icon, in pixels. */
export const MIN_SOCIAL_ICON_SIZE = 16;

/** The largest icon, in pixels. */
export const MAX_SOCIAL_ICON_SIZE = 64;

/**
 * The space, in pixels, on each side of an icon: a quarter of its size, and
 * never under 6, so the gap between two icons is half the icon.
 *
 * @param size - The icon size, in pixels.
 */
export function socialIconGap(size: number): number {
	return Math.max(6, Math.round(size / 4));
}

/** The links a social block can hold. */
export const MAX_SOCIAL_LINKS = 20;

/** A link of a social block: a network and the profile URL (`http` or `https`), or an empty URL while it is being written, which renders nothing. */
export const socialLinkSchema = z.object({
	network: z.enum(SOCIAL_NETWORK_IDS),
	url: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]),
});

/** A link of a social block. */
export type SocialLink = z.output<typeof socialLinkSchema>;

/** The attributes of a social block, with the defaults of a new one. */
export const socialAttributesSchema = z.object({
	alignment: z.enum(['left', 'center', 'right']).default('center'),
	/** Whether the block shows the social links of the template's brand kit instead of its own `links`. */
	brandLinks: z.boolean().default(false),
	links: z.array(socialLinkSchema).max(MAX_SOCIAL_LINKS).default([]),
	size: z.number().int().min(MIN_SOCIAL_ICON_SIZE).max(MAX_SOCIAL_ICON_SIZE).default(32),
	style: z.enum(SOCIAL_ICON_STYLES).default('color'),
});

/** The attributes of a social block. */
export type SocialAttributes = z.output<typeof socialAttributesSchema>;

/**
 * The path of an icon, under {@link SOCIAL_ICONS_PATH}.
 *
 * @example
 * ```ts
 * socialIconPath('github', 'black'); // '/social/black/github.png'
 * ```
 *
 * @param network - The network.
 * @param style - The icon set.
 */
export function socialIconPath(network: SocialNetwork, style: SocialIconStyle): string {
	return `${SOCIAL_ICONS_PATH}/${style}/${network}.png`;
}

/**
 * How many social blocks of a document have invalid attributes
 * ({@link socialAttributesSchema}).
 *
 * @param document - A template document.
 */
export function countInvalidSocialBlocks(document: TemplateDocument): number {
	const invalid = (node: TemplateNode) => node.type === SOCIAL_NODE_TYPE && !socialAttributesSchema.safeParse(node.attrs ?? {}).success;
	const count = (nodes: readonly TemplateNode[]): number => nodes.reduce((total, node) => total + (invalid(node) ? 1 : 0) + count(node.content ?? []), 0);
	return count(document.content);
}
