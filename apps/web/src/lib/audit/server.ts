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

import { auditOperations } from '@templr/api';
import { listWorkspaceAuditEvents } from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The audit log operations for the current request. */
export const auditForRequest = auditOperations({ audit: { listWorkspaceAuditEvents }, currentUser: currentEntitledUserId, quotas: configuredQuotas, refresh });
