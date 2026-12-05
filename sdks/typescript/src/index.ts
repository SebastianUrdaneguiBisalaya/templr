/**
 * Official TypeScript SDK for the Templr REST API.
 *
 * @example
 * ```ts
 * import { Templr } from '@templr/sdk';
 *
 * const templr = new Templr({ apiKey: process.env.TEMPLR_API_KEY ?? '', baseUrl: 'https://templr.example.com' });
 * const email = await templr.templates.render(templateId, { values: { name: 'Ada' } });
 * console.log(email.html);
 * ```
 *
 * @module
 */

export { Templr, type TemplrOptions } from './client.js';
export {
	APIConnectionError,
	APIError,
	type APIErrorDetails,
	APITimeoutError,
	AuthenticationError,
	BadRequestError,
	ConflictError,
	InternalServerError,
	NotFoundError,
	PayloadTooLargeError,
	PermissionDeniedError,
	RateLimitError,
	TemplrError,
	UnexpectedResponseError,
	UnprocessableEntityError,
	UploadError,
} from './errors.js';
export type { AssetFolders } from './resources/asset-folders.js';
export type { Assets, CreateUploadOptions, ImportAssetOptions, ListAssetsOptions, UpdateAssetOptions, UploadOptions } from './resources/assets.js';
export type { AuditEvents } from './resources/audit-events.js';
export type { Payments } from './resources/payments.js';
export type {
	CreateTemplateOptions,
	ListOptions,
	ListTemplatesOptions,
	ListVariablesOptions,
	RenderOptions,
	SortOrder,
	Templates,
	UpdateTemplateOptions,
	UpdateVariableOptions,
} from './resources/templates.js';
export type {
	Asset,
	AssetFolder,
	AssetUpload,
	AuditEvent,
	Deleted,
	ImageContentType,
	JsonValue,
	OpenApiDocument,
	Page,
	Payment,
	PresignedUpload,
	RenderedTemplate,
	SavedTemplate,
	Template,
	TemplateDocument,
	TemplateMark,
	TemplateNode,
	TemplateSummary,
	TemplateVariable,
	TemplateVersion,
	TemplateVersionSummary,
} from './schemas.js';
export type { Fetch } from './transport.js';
export { VERSION } from './version.js';
