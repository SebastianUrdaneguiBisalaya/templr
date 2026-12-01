import Link from 'next/link';
import { AUTH_PATHS } from '../paths';

interface BackToSignInProps {
	readonly label: string;
}

/** Link back to the sign-in page, shown below the secondary auth forms. */
export function BackToSignIn({ label }: BackToSignInProps) {
	return (
		<Link className='text-foreground hover:underline' href={AUTH_PATHS.signIn}>
			{label}
		</Link>
	);
}
