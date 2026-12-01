'use client';

import type { ReactNode } from 'react';
import { type AppPermission, Can } from './schema';

interface PermissionGateProps {
	readonly children: ReactNode;
	/** Rendered when the permission is missing. Nothing by default. */
	readonly fallback?: ReactNode;
	/** The permission required, or none to always render. */
	readonly permission?: AppPermission | undefined;
}

/** Renders `children` only when the user has `permission` in the active workspace. */
export function PermissionGate({ children, fallback, permission }: PermissionGateProps) {
	if (!permission) return children;
	return (
		<Can action={permission.action} fallback={fallback} resource={{ type: permission.resource }}>
			{children}
		</Can>
	);
}
