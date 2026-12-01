import { cn } from '@templr/ui/lib/utils';

interface LogoProps {
	readonly className?: string;
}

/** The Templr wordmark, shown on the auth pages and in the sidebar. */
export function Logo({ className }: LogoProps) {
	return <span className={cn('font-mono text-lg font-medium tracking-tight', className)}>Templr</span>;
}
