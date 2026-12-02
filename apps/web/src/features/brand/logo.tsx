import { cn } from '@templr/ui/lib/utils';
import Image from 'next/image';

interface LogoProps {
	readonly className?: string;
}

/** The Templr wordmark, shown on the auth pages and in the sidebar. */
export function Logo({ className }: LogoProps) {
	return <span className={cn('font-mono text-lg font-medium tracking-tight', className)}>Templr</span>;
}

/**
 * The Templr logo mark (`public/logo.png`). The image is white on a
 * transparent background, so it is inverted in the light theme.
 */
export function LogoMark({ className }: LogoProps) {
	return <Image src='/logo.png' alt='' width={20} height={20} className={cn('size-5 invert dark:invert-0', className)} />;
}
