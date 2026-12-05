/**
 * The {@link McpWriter} of the app: the domain packages' writes for an
 * already authorized workspace, with the plan quotas of the cloud.
 *
 * @module
 */

import { workspaceAssets } from '@templr/assets';
import { configuredQuotas } from '@templr/billing';
import { insertTemplate, saveTemplate, templateEditorUrl } from '@templr/templates';
import { z } from 'zod';
import type { McpWriter } from '../tools/writer';

/** The result of a quota check when there is no billing. */
const UNLIMITED = { data: null, ok: true } as const;

/** Writes to PostgreSQL and the bucket, filtered by the given workspace. */
export const databaseMcpWriter: McpWriter = {
	downloadImage: url => workspaceAssets.download(url),
	// `@templr/auth` already requires `BETTER_AUTH_URL` to start.
	editorUrl: templateId => templateEditorUrl(z.url().parse(process.env.BETTER_AUTH_URL), templateId),
	importImage: (workspaceId, image, input, actor) => workspaceAssets.importImage(workspaceId, image, input, actor),
	insertTemplate: (workspaceId, input, actor) => insertTemplate(workspaceId, input, actor),
	saveTemplate: (workspaceId, templateId, changes, actor) => saveTemplate(workspaceId, templateId, changes, actor),
	storageQuota: async (workspaceId, sizeBytes) => (configuredQuotas ? await configuredQuotas.checkStorage(workspaceId, sizeBytes, {}) : UNLIMITED),
	templateQuota: async workspaceId => (configuredQuotas ? await configuredQuotas.checkTemplate(workspaceId, {}) : UNLIMITED),
	updateAsset: (workspaceId, assetId, input) => workspaceAssets.update(workspaceId, assetId, input),
};
