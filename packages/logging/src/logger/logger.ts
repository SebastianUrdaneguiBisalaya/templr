/**
 * The shared Pino logger.
 *
 * @module
 */

import pino, { type DestinationStream, type Logger } from 'pino';
import { type LoggingConfig, readLoggingConfig } from './env';
import { prettyDestination } from './pretty';
import { REDACT_PATHS, REDACTED } from './redact';

/** Options of {@link createLogger}. */
export interface CreateLoggerOptions extends LoggingConfig {
	/** Where lines are written; standard output by default. */
	readonly destination?: DestinationStream;
}

/**
 * Creates a logger that redacts secrets ({@link REDACT_PATHS}) and writes JSON
 * lines (`json`) or readable lines (`pretty`).
 *
 * @param options - The level, the format and, optionally, the destination.
 */
export function createLogger(options: CreateLoggerOptions): Logger {
	const output = options.destination ?? process.stdout;
	const destination = options.format === 'pretty' ? prettyDestination(output) : output;
	return pino(
		{
			base: undefined,
			level: options.level,
			redact: { censor: REDACTED, paths: [...REDACT_PATHS] },
			timestamp: pino.stdTimeFunctions.epochTime,
		},
		destination
	);
}

/**
 * The application logger, configured from `LOG_LEVEL` and `NODE_ENV`. Use a
 * child per area (`logger.child({ module: 'auth' })`) and pass errors as
 * `err` so they are serialized with their stack.
 *
 * @example
 * ```ts
 * const log = logger.child({ module: 'auth' });
 * log.error({ err: result.error, code: result.error.code }, 'Failed to send OTP email');
 * ```
 */
export const logger: Logger = createLogger(readLoggingConfig());
