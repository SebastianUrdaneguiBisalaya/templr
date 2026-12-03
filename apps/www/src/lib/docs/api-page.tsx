'use client';

import { createOpenAPIPage } from 'fumadocs-openapi/ui';

/**
 * The page of one API operation: its parameters, body, responses and request
 * examples. The playground is off: the docs never ask for an API key.
 */
export const APIPage = createOpenAPIPage({
	playground: { enabled: false },
});
