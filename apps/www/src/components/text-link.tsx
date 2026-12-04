import Link from 'next/link';
import type { ReactNode } from 'react';

interface TextLinkProps {
	readonly children: ReactNode;
	/** Extra classes, e.g. the color of the text. */
	readonly className?: string;
	readonly href: string;
}

/** Whether `href` points to another site. */
function isExternal(href: string): boolean {
	return /^https?:\/\//.test(href);
}

/**
 * A text link of the landing page. Its text turns ink on hover. Links to
 * other sites open in a new tab.
 */
export function TextLink({ href, children, className = '' }: TextLinkProps) {
	const classes = `transition-colors duration-200 hover:text-ink ${className}`;
	if (isExternal(href)) {
		return (
			<a href={href} target='_blank' rel='noopener noreferrer' className={classes}>
				{children}
			</a>
		);
	}
	return (
		<Link href={href} className={classes}>
			{children}
		</Link>
	);
}
