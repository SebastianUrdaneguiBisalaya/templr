/**
 * Post-processes the Drizzle schema written by `auth generate`, which has no
 * options for these conventions:
 *
 * - Every timestamp is `timestamptz` (`withTimezone: true`).
 * - `session.active_organization_id` is a `uuid`, like every other id.
 * - A member without an explicit role defaults to `viewer` (the plugin's
 *   default `member` is not a Templr role).
 *
 * Usage: `bun scripts/normalize-schema.ts <schema-file>`.
 *
 * @module
 */

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: bun scripts/normalize-schema.ts <schema-file>');

const source = await Bun.file(file).text();
// The generator may quote with `'` or `"`; the result is formatted by Biome afterwards.
const normalized = source
	.replaceAll(/timestamp\((['"])([a-z_]+)\1\)/g, "timestamp('$2', { withTimezone: true })")
	.replace(/activeOrganizationId: text\((['"])active_organization_id\1\)/, "activeOrganizationId: uuid('active_organization_id')")
	.replace(/role: text\((['"])role\1\)\.default\((['"])member\2\)/, "role: text('role').default('viewer')");

await Bun.write(file, normalized);
