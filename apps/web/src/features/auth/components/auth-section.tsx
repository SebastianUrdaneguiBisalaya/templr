import type { ReactNode } from 'react';

interface AuthSectionProps {
	readonly children?: ReactNode;
	readonly description: string;
	/** Links below the form, e.g. "No account yet? Sign up". */
	readonly footer?: ReactNode;
	readonly title: string;
}

/** The layout of every auth page, straight on the page background: title, description, form and footer links. */
export function AuthSection({ children, description, footer, title }: AuthSectionProps) {
	return (
		<section className='flex w-full max-w-sm flex-col gap-6'>
			<header className='flex flex-col gap-1.5 text-center'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{title}</h1>
				<p className='text-sm text-muted-foreground'>{description}</p>
			</header>
			{children}
			{footer && <footer className='text-center text-sm text-muted-foreground'>{footer}</footer>}
		</section>
	);
}
