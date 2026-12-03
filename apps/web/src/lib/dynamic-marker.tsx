import { connection } from 'next/server';
import { Suspense } from 'react';

/** Waits for a request, so the content around it can still prerender. */
async function Connection() {
	await connection();
	return null;
}

/**
 * Renders nothing; tells Next.js a route has request-time content on purpose,
 * since the root layout's metadata reads `BETTER_AUTH_URL` at request time.
 * The rest of the page still prerenders into the static shell. Pages that are
 * otherwise fully static (e.g. the legal pages) render it themselves: the
 * development check only accepts the marker on the page, not in the layout.
 */
export function DynamicMarker() {
	return (
		<Suspense>
			<Connection />
		</Suspense>
	);
}
