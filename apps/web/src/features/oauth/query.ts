/**
 * The signed OAuth query of the consent page.
 *
 * @module
 */

/**
 * The query of the consent page, rebuilt from its search params, so the
 * server can verify its signature. Repeated params (`resource`, `ba_param`)
 * keep every value.
 *
 * @param params - The page's search params.
 */
export function oauthQueryOf(params: Readonly<Record<string, string | string[] | undefined>>): string {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item);
	}
	return query.toString();
}
