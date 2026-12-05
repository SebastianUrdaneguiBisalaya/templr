/**
 * `@templr/auth/api-keys/schemas`: the API key scopes, expirations and rate
 * limits, without the database or auth. Safe to import in Client Components,
 * e.g. to build the API key forms.
 *
 * @module
 */

export { type ApiKeyExpiration, apiKeyExpirationSchema, EXPIRATION_PRESET_DAYS, MAX_EXPIRATION_DAYS, MIN_EXPIRATION_DAYS } from './expiration';
export { MAX_RATE_LIMIT_REQUESTS, MAX_RATE_LIMIT_WINDOW_SECONDS, NO_RATE_LIMIT, type RateLimit, rateLimitSchema } from './rate-limit';
export { API_KEY_GRANTS, API_KEY_SCOPES, type ApiKeyGrant, type ApiKeyScope, apiKeyGrantSchema, apiKeyScopeSchema, GRANT_REQUIREMENTS } from './scopes';
