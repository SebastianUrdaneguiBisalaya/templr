/**
 * Paths of the settings page, without a locale prefix (the proxy serves it in
 * the user's locale).
 *
 * @module
 */

/** The workspace settings. */
export const SETTINGS_PATH = '/settings';

/**
 * The guide to connect an AI client to the MCP server, in the public docs.
 * Self-hosted instances link to it too.
 *
 * @param locale - The language of the docs.
 */
export function mcpDocsUrl(locale: string): string {
	return `https://templr.sebastianurdanegui.com/${locale}/docs/mcp`;
}
