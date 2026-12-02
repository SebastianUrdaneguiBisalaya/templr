/**
 * Where avatars are stored: `avatars/<userId>/<uuid>.<ext>`, apart from the
 * workspace images (`<workspaceId>/...`). They accept the same image types
 * and size as workspace images.
 *
 * @module
 */

import { IMAGE_TYPES, type ImageContentType } from '../assets/schemas';

/** The folder of every avatar in the bucket. */
const AVATARS_FOLDER = 'avatars';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** `avatars/<userId>/<uuid>.<ext>`. */
const AVATAR_KEY_PATTERN = new RegExp(`^${AVATARS_FOLDER}/(${UUID})/${UUID}\\.([a-z]+)$`);

/** The image type of each extension, the reverse of {@link IMAGE_TYPES}. */
const TYPE_OF_EXTENSION: ReadonlyMap<string, ImageContentType> = new Map(Object.entries(IMAGE_TYPES).map(([type, extension]) => [extension, type as ImageContentType])); // Object.entries loses the literal keys of IMAGE_TYPES.

/**
 * The folder of a user's avatars, e.g. `avatars/<userId>/`.
 *
 * @param userId - The avatar's owner.
 */
export function avatarFolder(userId: string): string {
	return `${AVATARS_FOLDER}/${userId}/`;
}

/**
 * The object key of a new avatar: in its owner's folder, unguessable and
 * with the type's extension.
 *
 * @param userId - The avatar's owner.
 * @param contentType - The image type.
 * @param id - The random part; a new UUID by default.
 */
export function avatarKey(userId: string, contentType: ImageContentType, id: string = crypto.randomUUID()): string {
	return `${avatarFolder(userId)}${id}.${IMAGE_TYPES[contentType]}`;
}

/**
 * Reads the image type of an avatar key, or `null` when the key is not an
 * avatar of `userId`, so a user can only confirm their own uploads.
 *
 * @param userId - The session user's id.
 * @param key - The key from the client.
 */
export function avatarContentType(userId: string, key: string): ImageContentType | null {
	const match = AVATAR_KEY_PATTERN.exec(key);
	if (!match || match[1] !== userId.toLowerCase()) return null;
	return TYPE_OF_EXTENSION.get(match[2] ?? '') ?? null;
}
