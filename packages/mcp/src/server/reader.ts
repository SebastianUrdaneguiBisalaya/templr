/**
 * The {@link McpReader} of the app: the domain packages' reads for an
 * already authorized workspace.
 *
 * @module
 */

import { workspaceAssetFolders, workspaceAssets } from '@templr/assets';
import { readBrandKits } from '@templr/brand-kits';
import { readComponents } from '@templr/components';
import { readTemplate, readTemplates, renderDraftTemplate } from '@templr/templates';
import type { McpReader } from '../tools/reader';

/** Reads PostgreSQL and the bucket, filtered by the given workspace. */
export const databaseMcpReader: McpReader = {
	assetFolders: workspaceId => workspaceAssetFolders.list(workspaceId),
	assetPreview: (workspaceId, asset) => workspaceAssets.preview(workspaceId, asset.id),
	assets: (workspaceId, query, scope, search) => workspaceAssets.list(workspaceId, query, scope, search),
	brandKits: workspaceId => readBrandKits(workspaceId),
	components: (workspaceId, query) => readComponents(workspaceId, query),
	preview: (workspaceId, templateId, values) => renderDraftTemplate(workspaceId, templateId, values),
	template: (workspaceId, templateId) => readTemplate(workspaceId, templateId),
	templates: (workspaceId, query) => readTemplates(workspaceId, query),
};
