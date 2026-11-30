/**
 * The audit log operations wired to the request. Server only.
 *
 * @example
 * ```tsx
 * // A Server Component
 * const events = await auditForRequest.list(workspaceId, { cursor });
 * ```
 *
 * @module
 */

import { listWorkspaceAuditEvents } from '@templr/auth';
import { refresh } from 'next/cache';
import { currentUserId } from '../session';
import { auditOperations } from './operations';

/** The audit log operations for the current request. */
export const auditForRequest = auditOperations({ audit: { listWorkspaceAuditEvents }, currentUser: currentUserId, refresh });
