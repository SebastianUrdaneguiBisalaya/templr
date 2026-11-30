/**
 * `@templr/logging`: the structured logger shared by route handlers, Server
 * Actions and packages. Built on Pino: JSON lines in production, readable
 * lines in development, level from `LOG_LEVEL`. API keys, OTP codes,
 * passwords, tokens, secrets, cookies and authorization headers are redacted.
 *
 * @example
 * ```ts
 * import { logger } from '@templr/logging';
 *
 * const log = logger.child({ module: 'mailing' });
 * log.info({ provider: 'smtp' }, 'Mailer ready');
 * ```
 *
 * @packageDocumentation
 */

export type { Logger } from 'pino';
export { LOG_LEVELS, type LogFormat, type LoggingConfig, type LoggingEnvironment, type LogLevel, readLoggingConfig } from './logger/env';
export { type CreateLoggerOptions, createLogger, logger } from './logger/logger';
export { formatLine, prettyDestination, type TextSink } from './logger/pretty';
export { REDACT_PATHS, REDACTED } from './logger/redact';
