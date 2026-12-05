/**
 * `@templr/audit`: the workspace audit log. Packages record who did what
 * (`recordAuditEvent`) after each change; owners and admins read it through
 * `listWorkspaceAuditEvents` in `@templr/auth`. Events are only inserted,
 * never changed or deleted by the app, and never store secrets.
 *
 * @example
 * ```ts
 * import { recordAuditEvent, userActor } from '@templr/audit';
 *
 * await recordAuditEvent({ action: 'template.created', actor: userActor(userId), metadata: { name }, resourceId: template.id, workspaceId });
 * ```
 *
 * @packageDocumentation
 */

export { type AuditEvent, type AuditReadResult, type ReadAuditEventsOptions, readAuditEvents } from './events/read';
export { type AuditEventRow, recordAuditEvent, toAuditRow } from './events/record';
export {
	AUDIT_ACTIONS,
	AUDIT_COALESCE_WINDOW_MS,
	type AuditAction,
	type AuditActor,
	type AuditEventInput,
	type AuditMetadata,
	type AuditMetadataValue,
	type AuditResourceType,
	apiKeyActor,
	auditMetadataSchema,
	MAX_METADATA_TEXT_LENGTH,
	sanitizeMetadata,
	userActor,
} from './events/schemas';
