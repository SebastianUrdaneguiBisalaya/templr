/**
 * The `draft` search param of the public REST API. By default the API serves
 * the latest published version of a template; `?draft=true` serves the draft
 * editors are working on instead.
 *
 * @module
 */

import { z } from 'zod';

/** `?draft=true|false` (also `1`/`0`, `yes`/`no`, `on`/`off`); `false` when missing. */
export const draftQuerySchema = z.object({ draft: z.stringbool().default(false) });

/** The search params of a request as a plain object, for Zod. */
export function searchParamsOf(request: Request): Record<string, string> {
	return Object.fromEntries(new URL(request.url).searchParams);
}
