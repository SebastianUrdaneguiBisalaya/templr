import type { ReactNode } from 'react';

interface ContainerProps {
	readonly children: ReactNode;
	/** Extra classes, e.g. the layout of the content. */
	readonly className?: string;
}

/** Centers the content of a landing page section at the page width (1200px), with side padding. */
export function Container({ children, className = '' }: ContainerProps) {
	return <div className={`mx-auto w-full max-w-[1200px] px-6 ${className}`}>{children}</div>;
}
