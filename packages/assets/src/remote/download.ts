/**
 * Downloads an image from a public URL, for uploads from a URL. The server
 * makes the request, so it is guarded against server-side request forgery:
 *
 * - only `http` and `https` on their default ports, without credentials;
 * - every address the host resolves to must be public (no loopback, private,
 *   link-local such as the cloud metadata endpoint, or reserved ranges);
 * - redirects are followed by hand, at most {@link MAX_REDIRECTS}, checking
 *   each new URL the same way;
 * - the body is read up to {@link MAX_ASSET_BYTES} and the whole download
 *   must finish within {@link DOWNLOAD_TIMEOUT_MS}.
 *
 * The host is resolved again by `fetch`, so a DNS server that answers
 * differently the second time could still point it elsewhere; the checks
 * close the common cases, not that one.
 *
 * @module
 */

import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import { IMAGE_TYPES, MAX_ASSET_BYTES, MAX_ASSET_NAME_LENGTH } from '../assets/schemas';
import { type AssetsResult, failure, success } from '../errors';

/** How many redirects are followed. */
export const MAX_REDIRECTS = 3;

/** How long a download may take, redirects included. */
export const DOWNLOAD_TIMEOUT_MS = 10_000;

/** An image downloaded from a URL. */
export interface RemoteImage {
	readonly bytes: Uint8Array;
	/** The file name, from the last segment of the final URL's path; `null` when it has none. */
	readonly name: string | null;
}

/** What a download depends on; injected for tests, which never use the network. */
export interface DownloadDeps {
	/** Makes the HTTP request. */
	readonly fetch: (url: URL, init: RequestInit) => Promise<Response>;
	/** Every address a host name resolves to. */
	readonly resolve: (hostname: string) => Promise<readonly string[]>;
}

/** The network: the global `fetch` and the system resolver. */
export const networkDownloadDeps: DownloadDeps = {
	fetch: (url, init) => fetch(url, init),
	resolve: async hostname => (await lookup(hostname, { all: true, verbatim: true })).map(entry => entry.address),
};

const DEFAULT_PORTS: Readonly<Record<string, string>> = { 'http:': '80', 'https:': '443' };

const rejected = (message: string) => failure('invalid_input', message);

/** Whether an address is a public unicast address; IPv4 addresses mapped into IPv6 are checked as IPv4. */
function isPublicAddress(address: string): boolean {
	if (!ipaddr.isValid(address)) return false;
	return ipaddr.process(address).range() === 'unicast';
}

/** Checks a URL may be requested: its scheme, port and credentials, and that every address of its host is public. */
async function checkUrl(url: URL, deps: DownloadDeps): Promise<AssetsResult<URL>> {
	const defaultPort = DEFAULT_PORTS[url.protocol];
	if (defaultPort === undefined) return rejected('The URL must use http or https.');
	if (url.port !== '' && url.port !== defaultPort) return rejected('The URL must use the default port of http or https.');
	if (url.username !== '' || url.password !== '') return rejected('The URL must not include credentials.');

	const hostname = url.hostname.replace(/^\[(.*)\]$/, '$1');
	let addresses: readonly string[];
	if (ipaddr.isValid(hostname)) {
		addresses = [hostname];
	} else {
		try {
			addresses = await deps.resolve(hostname);
		} catch {
			return rejected('The host of the URL could not be found.');
		}
	}
	if (addresses.length === 0 || !addresses.every(isPublicAddress)) return rejected('The URL must point to a public address.');
	return success(url);
}

/** Reads a response body up to the size limit. */
async function readBody(response: Response): Promise<AssetsResult<Uint8Array>> {
	const tooLarge = () => rejected(`The image must be at most ${MAX_ASSET_BYTES / 1024 / 1024} MiB.`);
	const declared = Number(response.headers.get('content-length'));
	if (Number.isFinite(declared) && declared > MAX_ASSET_BYTES) return tooLarge();
	if (!response.body) return rejected('The URL returned an empty file.');

	const chunks: Uint8Array[] = [];
	let total = 0;
	const reader = response.body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_ASSET_BYTES) {
			await reader.cancel();
			return tooLarge();
		}
		chunks.push(value);
	}
	if (total === 0) return rejected('The URL returned an empty file.');
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return success(bytes);
}

/** The file name in a URL's path, decoded and trimmed; `null` when there is none. */
function nameOf(url: URL): string | null {
	const segment = url.pathname.split('/').at(-1) ?? '';
	let name: string;
	try {
		name = decodeURIComponent(segment).trim();
	} catch {
		name = segment.trim();
	}
	return name === '' ? null : name.slice(0, MAX_ASSET_NAME_LENGTH);
}

/** Whether a `Content-Type` header names an image type that may be uploaded; a missing header is allowed, since the bytes are checked later. */
function acceptedContentType(header: string | null): boolean {
	if (header === null) return true;
	const type = header.split(';')[0]?.trim().toLowerCase() ?? '';
	return Object.hasOwn(IMAGE_TYPES, type);
}

/**
 * Downloads an image from a public URL. Only the transfer is checked here:
 * whether the bytes are an image is checked by the caller.
 *
 * @param url - The URL, as the client sent it.
 * @param deps - The network; {@link networkDownloadDeps} by default.
 * @returns The bytes and the file name, or `invalid_input` explaining why the URL was refused or failed.
 */
export async function downloadImage(url: string, deps: DownloadDeps = networkDownloadDeps): Promise<AssetsResult<RemoteImage>> {
	if (!URL.canParse(url)) return rejected('The URL is invalid.');
	const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
	let current = new URL(url);

	try {
		for (let redirects = 0; ; redirects += 1) {
			const checked = await checkUrl(current, deps);
			if (!checked.ok) return checked;
			const response = await deps.fetch(current, { headers: { accept: Object.keys(IMAGE_TYPES).join(', ') }, redirect: 'manual', signal });

			if (response.status >= 300 && response.status < 400) {
				await response.body?.cancel();
				const location = response.headers.get('location');
				if (location === null || !URL.canParse(location, current.href)) return rejected('The URL redirected without a valid location.');
				if (redirects >= MAX_REDIRECTS) return rejected(`The URL redirected more than ${MAX_REDIRECTS} times.`);
				current = new URL(location, current);
				continue;
			}
			if (!response.ok) {
				await response.body?.cancel();
				return rejected(`The URL answered with status ${response.status}.`);
			}
			if (!acceptedContentType(response.headers.get('content-type'))) {
				await response.body?.cancel();
				return rejected('The URL did not return a PNG, JPEG, GIF or WebP image.');
			}
			const body = await readBody(response);
			return body.ok ? success({ bytes: body.data, name: nameOf(current) }) : body;
		}
	} catch (thrown) {
		const timedOut = thrown instanceof Error && (thrown.name === 'TimeoutError' || thrown.name === 'AbortError');
		return rejected(timedOut ? 'The download of the URL took too long.' : 'The URL could not be downloaded.');
	}
}
