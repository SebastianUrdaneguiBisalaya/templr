'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { nextFromLocation, oauthQueryFromLocation, withNext } from '../paths';

interface AuthLinkProps {
	readonly children: ReactNode;
	/** An auth page, e.g. `AUTH_PATHS.signUp`. */
	readonly href: string;
}

/**
 * A link between auth pages that keeps the current `next` param and signed
 * OAuth query, so switching from sign-in to sign-up (or back) still returns to
 * e.g. an invitation or the MCP client being connected. They are read on
 * click, so the page needs no `<Suspense>` for the URL.
 */
export function AuthLink({ children, href }: AuthLinkProps) {
	const router = useRouter();

	function navigate(event: MouseEvent<HTMLAnchorElement>) {
		const next = nextFromLocation();
		const oauthQuery = oauthQueryFromLocation();
		if ((!next && !oauthQuery) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		router.push(withNext(href, next, oauthQuery));
	}

	return (
		<Link className='text-foreground hover:underline' href={href} onClick={navigate}>
			{children}
		</Link>
	);
}
