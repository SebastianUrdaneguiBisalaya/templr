import { AUTH_PATHS } from '../paths';
import { AuthLink } from './auth-link';

interface BackToSignInProps {
	readonly label: string;
}

/** Link back to the sign-in page, shown below the secondary auth forms; keeps the `next` param. */
export function BackToSignIn({ label }: BackToSignInProps) {
	return <AuthLink href={AUTH_PATHS.signIn}>{label}</AuthLink>;
}
