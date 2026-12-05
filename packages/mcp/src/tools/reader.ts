/**
 * What the MCP tools read, for a workspace that is already authorized. The
 * server wires it to the domain packages ({@link databaseMcpReader}); tests
 * pass fake data.
 *
 * @module
 */

import type { Asset, AssetFolder, AssetPage, AssetPreview, AssetScope } from '@templr/assets';
import type { BrandKit } from '@templr/brand-kits';
import type { ComponentSummary } from '@templr/components';
import type { Page, PageQuery, SortablePageQuery } from '@templr/database/pagination';
import type { TemplateValues } from '@templr/render/values';
import type { RenderedTemplate, Template, TemplateSummary } from '@templr/templates';

/** The error of a failed read: the code and message of the domain package's error. */
export interface ReadError {
	/** A machine-readable code, e.g. `not_found`. */
	readonly code: string;
	/** Every validation problem found, so the model can fix them. */
	readonly issues?: readonly string[];
	/** A human-readable description. */
	readonly message: string;
}

/** The result of a read. */
export type ReadResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ReadError };

/**
 * The reads of the MCP tools. Every method receives an authorized workspace
 * id and only returns what belongs to it.
 */
export interface McpReader {
	/** The asset folders of the workspace by name, with how many images each holds. */
	readonly assetFolders: (workspaceId: string) => Promise<ReadResult<readonly AssetFolder[]>>;
	/** The small WebP preview of an image of the workspace. */
	readonly assetPreview: (workspaceId: string, asset: Asset) => Promise<ReadResult<AssetPreview>>;
	/** A page of the workspace's confirmed images, newest first; `search` filters by name and description. */
	readonly assets: (workspaceId: string, query: PageQuery, scope: AssetScope, search: string | undefined) => Promise<ReadResult<AssetPage>>;
	/** Every brand kit of the workspace with its settings, the default first. */
	readonly brandKits: (workspaceId: string) => Promise<ReadResult<readonly BrandKit[]>>;
	/** A page of the workspace's reusable components, without their documents. */
	readonly components: (workspaceId: string, query: SortablePageQuery) => Promise<ReadResult<Page<ComponentSummary>>>;
	/** The draft of a template of the workspace rendered to email HTML. */
	readonly preview: (workspaceId: string, templateId: string, values: TemplateValues | undefined) => Promise<ReadResult<RenderedTemplate>>;
	/** A template of the workspace with its document. */
	readonly template: (workspaceId: string, templateId: string) => Promise<ReadResult<Template>>;
	/** A page of the workspace's templates, without their documents. */
	readonly templates: (workspaceId: string, query: SortablePageQuery) => Promise<ReadResult<Page<TemplateSummary>>>;
}
