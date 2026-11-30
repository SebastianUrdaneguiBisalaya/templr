/**
 * Reads the logging configuration from environment variables.
 *
 * | Variable | Description |
 * | --- | --- |
 * | `LOG_LEVEL` | `fatal`, `error`, `warn`, `info` (default), `debug`, `trace` or `silent` |
 * | `NODE_ENV` | `production` writes JSON lines; anything else writes readable lines |
 *
 * @module
 */

import { z } from 'zod';

/** Every log level, from most to least severe, plus `silent` to turn logging off. */
export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** A log level, or `silent`. */
export type LogLevel = (typeof LOG_LEVELS)[number];

/** How log lines are written: JSON for machines, or readable text for development. */
export type LogFormat = 'json' | 'pretty';

/** The logging configuration. */
export interface LoggingConfig {
	readonly format: LogFormat;
	readonly level: LogLevel;
}

const envSchema = z.object({
	LOG_LEVEL: z
		.string()
		.optional()
		.transform(value => value?.trim().toLowerCase() || undefined)
		.pipe(z.enum(LOG_LEVELS, { error: `LOG_LEVEL must be one of: ${LOG_LEVELS.join(', ')}.` }).default('info')),
	NODE_ENV: z.string().optional(),
});

/** The environment variables the logging configuration is read from. */
export type LoggingEnvironment = Readonly<Record<string, string | undefined>>;

/**
 * Parses the logging configuration. Throws on an invalid `LOG_LEVEL`, so a
 * misconfigured instance fails at startup instead of logging at the wrong level.
 *
 * @param source - The environment, `process.env` by default.
 */
export function readLoggingConfig(source: LoggingEnvironment = process.env): LoggingConfig {
	const parsed = envSchema.safeParse(source);
	if (!parsed.success) throw new Error(`Invalid logging environment:\n${z.prettifyError(parsed.error)}`);
	return { format: parsed.data.NODE_ENV === 'production' ? 'json' : 'pretty', level: parsed.data.LOG_LEVEL };
}
