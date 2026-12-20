/**
 * Generates the PNG icons of the social block (Gmail does not show SVG), served
 * by the instance from `public/social/<style>/<network>.png`: the color logos
 * of svgl (`@ridemountainpig/svgl-react`) and the monochrome icons of Simple
 * Icons in black, gray and white. Runs before `next build` and `next dev`,
 * fully offline: every icon comes from an installed package.
 *
 * Simple Icons has no LinkedIn icon (removed at the brand's request), so its
 * monochrome icons are the svgl logo in one color, with the letters cut out.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import {
	Behance,
	Bluesky,
	Discord,
	Dribbble,
	Facebook,
	GitHubLight,
	Instagram,
	LinkedIn,
	Mastodon,
	Pinterest,
	Reddit,
	Snapchat,
	Spotify,
	Telegram,
	ThreadsLight,
	TikTokLight,
	Twitch,
	WhatsApp,
	XLight,
	YouTube,
} from '@ridemountainpig/svgl-react';
import { SOCIAL_ICON_FILE_SIZE, SOCIAL_ICON_STYLES, SOCIAL_ICONS_PATH, type SocialIconStyle, type SocialNetwork, socialIconPath } from '@templr/templates/schemas';
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
	type SimpleIcon,
	siBehance,
	siBluesky,
	siDiscord,
	siDribbble,
	siFacebook,
	siGithub,
	siInstagram,
	siMastodon,
	siPinterest,
	siReddit,
	siSnapchat,
	siSpotify,
	siTelegram,
	siThreads,
	siTiktok,
	siTwitch,
	siWhatsapp,
	siX,
	siYoutube,
} from 'simple-icons';

/** The sources of each network: its svgl logo and its Simple Icons icon (`null` when Simple Icons has none). */
const SOURCES: Readonly<Record<SocialNetwork, { readonly color: ComponentType; readonly mono: SimpleIcon | null }>> = {
	behance: { color: Behance, mono: siBehance },
	bluesky: { color: Bluesky, mono: siBluesky },
	discord: { color: Discord, mono: siDiscord },
	dribbble: { color: Dribbble, mono: siDribbble },
	facebook: { color: Facebook, mono: siFacebook },
	github: { color: GitHubLight, mono: siGithub },
	instagram: { color: Instagram, mono: siInstagram },
	linkedin: { color: LinkedIn, mono: null },
	mastodon: { color: Mastodon, mono: siMastodon },
	pinterest: { color: Pinterest, mono: siPinterest },
	reddit: { color: Reddit, mono: siReddit },
	snapchat: { color: Snapchat, mono: siSnapchat },
	spotify: { color: Spotify, mono: siSpotify },
	telegram: { color: Telegram, mono: siTelegram },
	threads: { color: ThreadsLight, mono: siThreads },
	tiktok: { color: TikTokLight, mono: siTiktok },
	twitch: { color: Twitch, mono: siTwitch },
	whatsapp: { color: WhatsApp, mono: siWhatsapp },
	x: { color: XLight, mono: siX },
	youtube: { color: YouTube, mono: siYoutube },
};

/** The fill of each monochrome set. */
const MONO_COLORS: Readonly<Record<Exclude<SocialIconStyle, 'color'>, string>> = { black: '#000000', gray: '#737373', white: '#ffffff' };

/** The folder the icons are written to: `public` + {@link SOCIAL_ICONS_PATH}. */
const OUTPUT = join(import.meta.dir, '..', 'public');

/** How much of the square each logo fills, so every icon looks the same size next to the others. */
const DEFAULT_FILL = 0.86;

/** Logos that look bigger than the rest at the same size: X is a solid shape that touches every edge. */
const FILL: Partial<Record<SocialNetwork, number>> = { x: 0.7 };

/** An SVG centered in a transparent square, so wide logos are not stretched when shown square. */
function square(svg: string, fill: number): string {
	const size = SOCIAL_ICON_FILE_SIZE;
	const inner = Math.round(size * fill);
	const offset = (size - inner) / 2;
	// The outer `<svg>` tag's own size and fit are replaced with the logo's room in the square.
	const fitted = svg.replace(/^<svg\b[^>]*>/, tag =>
		tag
			.replace(/\s(?:width|height|preserveAspectRatio|x|y)="[^"]*"/g, '')
			.replace('<svg', `<svg x="${offset}" y="${offset}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet"`)
	);
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${fitted}</svg>`;
}

/** The SVG of an icon in a style. */
function iconSvg(network: SocialNetwork, style: SocialIconStyle): string {
	const { color, mono } = SOURCES[network];
	const Logo = color;
	const logo = renderToStaticMarkup(<Logo />);
	if (style === 'color') return logo;
	const fill = MONO_COLORS[style];
	// LinkedIn: its logo has one shape with the letters as holes, so one fill keeps them cut out.
	if (mono === null) return logo.replace(/fill="(?!none)[^"]*"/g, `fill="${fill}"`);
	return mono.svg.replace('<svg', `<svg fill="${fill}"`);
}

async function main() {
	let written = 0;
	for (const style of SOCIAL_ICON_STYLES) {
		await mkdir(join(OUTPUT, SOCIAL_ICONS_PATH, style), { recursive: true });
		for (const network of Object.keys(SOURCES) as SocialNetwork[]) {
			// `Object.keys` loses the key type; `SOURCES` is a record of exactly these networks.
			const png = new Resvg(square(iconSvg(network, style), FILL[network] ?? DEFAULT_FILL)).render().asPng();
			await writeFile(join(OUTPUT, socialIconPath(network, style)), png);
			written += 1;
		}
	}
	console.log(`Social icons: ${written} PNG files in public${SOCIAL_ICONS_PATH}.`);
}

await main();
