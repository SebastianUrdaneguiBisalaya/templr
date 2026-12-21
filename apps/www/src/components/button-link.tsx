import Link from 'next/link';
import type { ReactNode } from 'react';

/** The look of a button: filled in ink, or outlined in gray (`ghost`) or ink (`outline`). */
export type ButtonVariant = 'primary' | 'ghost' | 'outline';

/** The height of a button. */
export type ButtonSize = 'default' | 'sm';

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
	primary: 'bg-ink text-white hover:bg-ink-soft',
	ghost: 'bg-transparent text-ink ring-1 ring-inset ring-line-strong hover:bg-wash',
	outline: 'bg-transparent text-ink ring-1 ring-inset ring-ink hover:bg-wash',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
	default: 'h-10 px-[18px] text-sm',
	sm: 'h-[34px] px-3.5 text-[13px]',
};

interface ButtonLinkProps {
	readonly children: ReactNode;
	/** Stretches the button to the width of its container. */
	readonly fullWidth?: boolean;
	readonly href: string;
	readonly size?: ButtonSize;
	/** The id of the click event sent to Google Tag Manager (`data-track`), once the visitor accepts analytics. */
	readonly track?: string;
	readonly variant?: ButtonVariant;
}

/** A link shaped as a pill button, the calls to action of the landing page. On hover only its background changes; it never moves. */
export function ButtonLink({ href, children, fullWidth = false, variant = 'primary', size = 'default', track }: ButtonLinkProps) {
	return (
		<Link
			href={href}
			data-track={track}
			className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-200 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''}`}
		>
			{children}
		</Link>
	);
}
