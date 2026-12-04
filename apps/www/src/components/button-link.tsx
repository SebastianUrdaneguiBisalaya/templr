import Link from 'next/link';
import type { ReactNode } from 'react';

/** The look of a button: filled in ink, or outlined. */
export type ButtonVariant = 'primary' | 'ghost';

/** The height of a button. */
export type ButtonSize = 'default' | 'sm';

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
	primary: 'bg-ink text-white',
	ghost: 'bg-transparent text-ink ring-1 ring-inset ring-line-strong',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
	default: 'h-10 px-[18px] text-sm',
	sm: 'h-[34px] px-3.5 text-[13px]',
};

interface ButtonLinkProps {
	readonly children: ReactNode;
	readonly href: string;
	readonly size?: ButtonSize;
	readonly variant?: ButtonVariant;
}

/** A link shaped as a pill button, the calls to action of the landing page. */
export function ButtonLink({ href, children, variant = 'primary', size = 'default' }: ButtonLinkProps) {
	return (
		<Link
			href={href}
			className={`inline-flex items-center gap-2 rounded-full font-medium transition-transform duration-200 hover:-translate-y-px ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]}`}
		>
			{children}
		</Link>
	);
}
