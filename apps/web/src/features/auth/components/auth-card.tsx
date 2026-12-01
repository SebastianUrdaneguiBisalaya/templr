import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@templr/ui/components/card';
import type { ReactNode } from 'react';

interface AuthCardProps {
	readonly children?: ReactNode;
	readonly description: string;
	/** Links below the form, e.g. "No account yet? Sign up". */
	readonly footer?: ReactNode;
	readonly title: string;
}

/** The frame of every auth page: title, description, form and footer links. */
export function AuthCard({ children, description, footer, title }: AuthCardProps) {
	return (
		<Card className='w-full max-w-sm'>
			<CardHeader>
				<CardTitle className='text-lg'>{title}</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			{children && <CardContent>{children}</CardContent>}
			{footer && <CardFooter className='justify-center text-sm text-muted-foreground'>{footer}</CardFooter>}
		</Card>
	);
}
