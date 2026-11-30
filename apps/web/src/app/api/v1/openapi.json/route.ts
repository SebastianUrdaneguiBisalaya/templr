import { apiRoute, preflightRoute } from '@/lib/api/route';
import { buildOpenApiDocument } from '@/lib/api/v1/openapi';

/** Built once: the document only changes with the code. */
const document = buildOpenApiDocument();

/** `GET /api/v1/openapi.json`: the OpenAPI 3.1 document of the REST API v1. Public: no API key needed. */
export const GET = apiRoute('/api/v1/openapi.json', (_request: Request, _context: RouteContext<'/api/v1/openapi.json'>) => Promise.resolve(Response.json(document)));

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/openapi.json', ['GET']);
