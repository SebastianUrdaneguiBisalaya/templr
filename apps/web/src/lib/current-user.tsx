'use client';

/**
 * The signed-in user for Client Components. The sidebar and every protected
 * page (`WorkspaceGate`) read the session on the server and render
 * {@link SessionProvider} with the public fields, so components read the user
 * from memory instead of the network.
 * Nothing is stored in the browser: every load reads the session again.
 *
 * @module
 */

import type { PublicUser } from '@templr/auth';
import { createContext, type ReactNode, useContext } from 'react';

const CurrentUserContext = createContext<PublicUser | null>(null);

interface SessionProviderProps {
	readonly children: ReactNode;
	/** The signed-in user, read on the server. */
	readonly user: PublicUser;
}

/** Gives the Client Components below the signed-in user. */
export function SessionProvider({ children, user }: SessionProviderProps) {
	return <CurrentUserContext value={user}>{children}</CurrentUserContext>;
}

/**
 * The signed-in user. Only works below {@link SessionProvider}, i.e. on the
 * sidebar and the pages of the `(dashboard)` layout; anywhere else it is a programming error.
 */
export function useCurrentUser(): PublicUser {
	const user = useContext(CurrentUserContext);
	if (user === null) throw new Error('useCurrentUser must be used inside SessionProvider (`WorkspaceGate` or the sidebar).');
	return user;
}
