/**
 * Every route of the REST API v1, keyed by its Next.js route pattern, with
 * one handler per HTTP method and the browser preflight (`OPTIONS`). Each
 * `app/api/v1/.../route.ts` exports the entry of its pattern, so this table is
 * the single list the OpenAPI document is checked against.
 *
 * @module
 */

import { apiRoute, preflightRoute } from '../http/route';
import { confirmAssetUpload, createAssetUpload, deleteAsset, importAsset, listAssetFolders, listAssets, updateAsset } from './assets';
import { listAuditEvents } from './audit';
import type { StaticRouteContext } from './context';
import { buildOpenApiDocument } from './openapi';
import { listPayments } from './payments';
import { createTemplate, getTemplate, listTemplates, listTemplateVariables, renderTemplate, updateTemplate, updateTemplateVariable } from './templates';

/** Built once: the document only changes with the code. */
const openApiDocument = buildOpenApiDocument();

/** `GET /api/v1/openapi.json`: the OpenAPI 3.1 document of the REST API v1. Public: no API key needed. */
const getOpenApiDocument = apiRoute('/api/v1/openapi.json', (_request: Request, _context: StaticRouteContext) => Promise.resolve(Response.json(openApiDocument)));

/** The v1 routes; see the module documentation. */
export const V1_ROUTES = {
	'/api/v1/assets': { GET: listAssets, OPTIONS: preflightRoute('/api/v1/assets', ['GET', 'POST']), POST: createAssetUpload },
	'/api/v1/asset-folders': { GET: listAssetFolders, OPTIONS: preflightRoute('/api/v1/asset-folders', ['GET']) },
	'/api/v1/assets/import': { OPTIONS: preflightRoute('/api/v1/assets/import', ['POST']), POST: importAsset },
	'/api/v1/assets/[id]': { DELETE: deleteAsset, OPTIONS: preflightRoute('/api/v1/assets/[id]', ['DELETE', 'PATCH']), PATCH: updateAsset },
	'/api/v1/assets/[id]/confirm': { OPTIONS: preflightRoute('/api/v1/assets/[id]/confirm', ['POST']), POST: confirmAssetUpload },
	'/api/v1/audit-events': { GET: listAuditEvents, OPTIONS: preflightRoute('/api/v1/audit-events', ['GET']) },
	'/api/v1/payments': { GET: listPayments, OPTIONS: preflightRoute('/api/v1/payments', ['GET']) },
	'/api/v1/openapi.json': { GET: getOpenApiDocument, OPTIONS: preflightRoute('/api/v1/openapi.json', ['GET']) },
	'/api/v1/templates': { GET: listTemplates, OPTIONS: preflightRoute('/api/v1/templates', ['GET', 'POST']), POST: createTemplate },
	'/api/v1/templates/[id]': { GET: getTemplate, OPTIONS: preflightRoute('/api/v1/templates/[id]', ['GET', 'PATCH']), PATCH: updateTemplate },
	'/api/v1/templates/[id]/render': { OPTIONS: preflightRoute('/api/v1/templates/[id]/render', ['POST']), POST: renderTemplate },
	'/api/v1/templates/[id]/variables': { GET: listTemplateVariables, OPTIONS: preflightRoute('/api/v1/templates/[id]/variables', ['GET']) },
	'/api/v1/templates/[id]/variables/[key]': { OPTIONS: preflightRoute('/api/v1/templates/[id]/variables/[key]', ['PATCH']), PATCH: updateTemplateVariable },
} as const;

/** A v1 route pattern, e.g. `/api/v1/templates/[id]`. */
export type V1RoutePattern = keyof typeof V1_ROUTES;
