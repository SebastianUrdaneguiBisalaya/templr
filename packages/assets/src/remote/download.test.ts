import { describe, expect, test } from 'bun:test';
import { MAX_ASSET_BYTES } from '../assets/schemas';
import { type DownloadDeps, downloadImage } from './download';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

/** The addresses of the fake resolver, by host name. */
const HOSTS: Readonly<Record<string, readonly string[]>> = {
	'cdn.example.com': ['93.184.215.14'],
	'dual.example.com': ['93.184.215.14', '10.0.0.5'],
	'internal.example.com': ['192.168.1.10'],
	'mapped.example.com': ['::ffff:127.0.0.1'],
	'metadata.example.com': ['169.254.169.254'],
	'v6.example.com': ['2606:4700::6810:84e5'],
};

/** Fake network: every requested URL is recorded and answered by `respond`; nothing leaves the machine. */
function network(respond: (url: URL) => Response) {
	const requested: string[] = [];
	const deps: DownloadDeps = {
		fetch: url => {
			requested.push(url.href);
			return Promise.resolve(respond(url));
		},
		resolve: hostname => {
			const addresses = HOSTS[hostname];
			return addresses ? Promise.resolve(addresses) : Promise.reject(new Error('ENOTFOUND'));
		},
	};
	return { deps, requested };
}

const image = (body: ConstructorParameters<typeof Response>[0] = PNG_BYTES, headers: ResponseInit['headers'] = { 'content-type': 'image/png' }) => new Response(body, { headers, status: 200 });

describe('downloadImage', () => {
	test('downloads an image from a public host, naming it after the URL path', async () => {
		const { deps } = network(() => image());

		expect(await downloadImage('https://cdn.example.com/brand/Logo%20Red.png?v=2', deps)).toEqual({ data: { bytes: PNG_BYTES, name: 'Logo Red.png' }, ok: true });
		expect((await downloadImage('https://v6.example.com/', deps)).data?.name).toBeNull();
	});

	test('refuses private, loopback, link-local and mapped addresses without requesting them', async () => {
		const { deps, requested } = network(() => image());
		const urls = [
			'http://127.0.0.1/a.png',
			'http://[::1]/a.png',
			'http://169.254.169.254/latest/meta-data',
			'https://metadata.example.com/a.png',
			'https://internal.example.com/a.png',
			'https://dual.example.com/a.png',
			'https://mapped.example.com/a.png',
			'https://localhost/a.png',
		];

		for (const url of urls) expect((await downloadImage(url, deps)).error?.code).toBe('invalid_input');
		expect(requested).toEqual([]);
	});

	test('refuses other schemes, other ports, credentials and malformed URLs', async () => {
		const { deps, requested } = network(() => image());

		for (const url of ['ftp://cdn.example.com/a.png', 'file:///etc/passwd', 'https://cdn.example.com:8443/a.png', 'https://user:secret@cdn.example.com/a.png', 'not a url']) {
			expect((await downloadImage(url, deps)).error?.code).toBe('invalid_input');
		}
		expect(requested).toEqual([]);
	});

	test('follows redirects, checking every new URL', async () => {
		const toPublic = network(url => (url.pathname === '/old.png' ? Response.redirect('https://v6.example.com/new.png', 301) : image()));
		expect((await downloadImage('https://cdn.example.com/old.png', toPublic.deps)).data?.name).toBe('new.png');
		expect(toPublic.requested).toEqual(['https://cdn.example.com/old.png', 'https://v6.example.com/new.png']);

		const toPrivate = network(() => Response.redirect('http://169.254.169.254/latest/meta-data', 302));
		expect((await downloadImage('https://cdn.example.com/a.png', toPrivate.deps)).error?.code).toBe('invalid_input');
		expect(toPrivate.requested).toEqual(['https://cdn.example.com/a.png']);
	});

	test('stops after three redirects', async () => {
		const { deps, requested } = network(url => Response.redirect(`https://cdn.example.com/${requested.length}${url.pathname}`, 302));

		expect((await downloadImage('https://cdn.example.com/a.png', deps)).error?.message).toContain('more than 3 times');
		expect(requested).toHaveLength(4);
	});

	test('refuses error statuses, other content types, empty files and files over the limit', async () => {
		const answers = [
			new Response('missing', { status: 404 }),
			image('<html></html>', { 'content-type': 'text/html' }),
			image(new Uint8Array()),
			image(PNG_BYTES, { 'content-length': String(MAX_ASSET_BYTES + 1), 'content-type': 'image/png' }),
			image(new Uint8Array(MAX_ASSET_BYTES + 1)),
		];

		for (const answer of answers) {
			const { deps } = network(() => answer);
			expect((await downloadImage('https://cdn.example.com/a.png', deps)).error?.code).toBe('invalid_input');
		}
	});

	test('reports a failed request as invalid input', async () => {
		const deps: DownloadDeps = { fetch: () => Promise.reject(new TypeError('fetch failed')), resolve: () => Promise.resolve(['93.184.215.14']) };

		expect(await downloadImage('https://cdn.example.com/a.png', deps)).toMatchObject({ error: { code: 'invalid_input', message: 'The URL could not be downloaded.' }, ok: false });
	});
});
