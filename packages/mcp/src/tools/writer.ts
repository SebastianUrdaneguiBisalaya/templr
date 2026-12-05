/**
 * What the MCP tools write, for a workspace that is already authorized with
 * write access. The server wires it to the domain packages
 * ({@link databaseMcpWriter}); tests pass fake data.
 *
 * @module
 */

import type { Asset, ImportAssetInput, RemoteImage, UpdateAssetInput } from '@templr/assets';
import type { AuditActor } from '@templr/audit';
import type { Template, WriteTemplateChanges, WriteTemplateInput } from '@templr/templates';
import type { ReadResult } from './reader';

/**
 * The writes of the MCP tools. Every method that takes a workspace id receives
 * an authorized one and only changes what belongs to it.
 */
export interface McpWriter {
	/** Downloads an image from a public URL; nothing is stored. */
	readonly downloadImage: (url: string) => Promise<ReadResult<RemoteImage>>;
	/** The link that opens a template in the editor. */
	readonly editorUrl: (templateId: string) => string;
	/** Stores a downloaded image. */
	readonly importImage: (workspaceId: string, image: RemoteImage, input: ImportAssetInput, actor: AuditActor) => Promise<ReadResult<Asset>>;
	/** Creates a draft after checking its document. */
	readonly insertTemplate: (workspaceId: string, input: WriteTemplateInput, actor: AuditActor) => Promise<ReadResult<Template>>;
	/** Changes the draft of a template. */
	readonly saveTemplate: (workspaceId: string, templateId: string, changes: WriteTemplateChanges, actor: AuditActor) => Promise<ReadResult<Template>>;
	/** Whether the plan of the workspace owner has room for an image of `sizeBytes`. */
	readonly storageQuota: (workspaceId: string, sizeBytes: number) => Promise<ReadResult<null>>;
	/** Whether the plan of the workspace owner allows one more template. */
	readonly templateQuota: (workspaceId: string) => Promise<ReadResult<null>>;
	/** Changes the description of an image. */
	readonly updateAsset: (workspaceId: string, assetId: string, input: UpdateAssetInput) => Promise<ReadResult<Asset>>;
}
