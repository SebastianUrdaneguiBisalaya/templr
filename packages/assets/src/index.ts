/**
 * `@templr/assets`: images for templates and user avatars, stored in the S3-compatible bucket
 * each instance configures (`S3_*` variables). The server only signs
 * uploads; files go from the client straight to the bucket and are served
 * publicly, because email clients load them without credentials. Every
 * error is returned as an {@link AssetsResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * const upload = await createAssetUpload(userId, workspaceId, { contentType: 'image/png', sizeBytes: file.size });
 * if (!upload.ok) return upload.error.code; // 'invalid_input' | 'forbidden' | 'storage_not_configured' ...
 *
 * const form = new FormData();
 * for (const [name, value] of Object.entries(upload.data.upload.fields)) form.append(name, value);
 * form.append('file', file);
 * await fetch(upload.data.upload.url, { body: form, method: 'POST' });
 *
 * const asset = await confirmAssetUpload(userId, workspaceId, upload.data.assetId);
 * // asset.data.url goes into the template
 * ```
 *
 * @packageDocumentation
 */

export { confirmAssetUpload, createAssetUpload, deleteAsset, listAssets, updateAsset, workspaceAssets } from './assets/manage';
export type { AssetChanges, AssetRecord, AssetRepository, AssetScope, NewAsset, ReadyAsset } from './assets/repository';
export {
	assetKey,
	assetSearchSchema,
	type CreateUploadInput,
	createUploadInputSchema,
	IMAGE_TYPES,
	type ImageContentType,
	type ImportAssetInput,
	importAssetInputSchema,
	MAX_ASSET_BYTES,
	MAX_ASSET_DESCRIPTION_LENGTH,
	MAX_ASSET_DIMENSION,
	MAX_ASSET_SEARCH_LENGTH,
	MAX_ASSET_URL_LENGTH,
	UPLOAD_EXPIRES_IN_SECONDS,
	type UpdateAssetInput,
	updateAssetInputSchema,
} from './assets/schemas';
export { type Asset, type AssetPage, type AssetPreview, type AssetService, type AssetServiceDeps, type AssetUpload, assetListQuerySchema, assetService } from './assets/service';
export { confirmAvatarUpload, createAvatarUpload } from './avatars/manage';
export { avatarContentType, avatarFolder, avatarKey } from './avatars/schemas';
export { type Avatar, type AvatarProfile, type AvatarService, type AvatarServiceDeps, type AvatarUpload, avatarService } from './avatars/service';
export { AssetsError, type AssetsErrorCode, type AssetsResult } from './errors';
export { createAssetFolder, deleteAssetFolder, getAssetFolder, listAssetFolders, renameAssetFolder, workspaceAssetFolders } from './folders/manage';
export type { AssetFolderRecord, AssetFolderRepository } from './folders/repository';
export { type FolderInput, folderInputSchema, MAX_FOLDER_NAME_LENGTH } from './folders/schemas';
export { type AssetFolder, type AssetFolderService, type AssetFolderServiceDeps, assetFolderService, type DeletedAssetFolder } from './folders/service';
export { type InspectedImage, inspectImage } from './images/inspect';
export { createPreview, PREVIEW_CONTENT_TYPE, PREVIEW_SIZE, previewKey } from './images/preview';
export { DOWNLOAD_TIMEOUT_MS, type DownloadDeps, downloadImage, MAX_REDIRECTS, networkDownloadDeps, type RemoteImage } from './remote/download';
export { SOCIAL_ICONS_FOLDER, type SocialIconFile, type SocialIconsSync, socialIconsPublicUrl, syncConfiguredSocialIcons, syncSocialIcons } from './social-icons/sync';
export { readStorageConfig, type StorageConfig, type StorageEnvironment } from './storage/env';
export { createS3Storage, type ObjectContent, type ObjectStorage, type PresignedUpload, type PutObject, type StoredObject, type UploadPolicy } from './storage/storage';
