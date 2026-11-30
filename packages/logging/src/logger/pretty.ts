/**
 * A readable output for development: turns each JSON log line into
 * `12:30:05.123 INFO  [module] message key=value`. Synchronous and without
 * worker threads, so it works inside Next.js.
 *
 * @module
 */

import type { DestinationStream } from 'pino';
import { z } from 'zod';

/** Pino's numeric levels and their labels. */
const LEVEL_LABELS: Readonly<Record<number, string>> = { 10: 'TRACE', 20: 'DEBUG', 30: 'INFO', 40: 'WARN', 50: 'ERROR', 60: 'FATAL' };

/** Fields shown in the line itself, or not worth repeating. */
const OMITTED_FIELDS = new Set(['hostname', 'level', 'module', 'msg', 'pid', 'time']);

const lineSchema = z.looseObject({
	level: z.number(),
	module: z.string().optional(),
	msg: z.string().optional(),
	time: z.number(),
});

const recordSchema = z.record(z.string(), z.json());

/** Writes text somewhere, e.g. `process.stdout`. */
export interface TextSink {
	write(text: string): void;
}

/**
 * Formats one JSON log line. Lines that are not Pino JSON are returned as is.
 *
 * @param line - A JSON line written by Pino.
 */
export function formatLine(line: string): string {
	let json: z.core.util.JSONType;
	try {
		json = z.json().parse(JSON.parse(line));
	} catch {
		return line;
	}
	const parsed = lineSchema.safeParse(json);
	const record = recordSchema.safeParse(json);
	if (!(parsed.success && record.success)) return line;

	const { level, module, msg, time } = parsed.data;
	const label = (LEVEL_LABELS[level] ?? String(level)).padEnd(5);
	const clock = new Date(time).toISOString().slice(11, 23);
	const extra = Object.entries(record.data)
		.filter(([key]) => !OMITTED_FIELDS.has(key))
		.map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`);
	return [clock, label, module ? `[${module}]` : undefined, msg, ...extra].filter(part => part !== undefined && part !== '').join(' ');
}

/**
 * A Pino destination that writes readable lines to `sink`.
 *
 * @param sink - Where the formatted lines go.
 */
export function prettyDestination(sink: TextSink): DestinationStream {
	return {
		write(chunk: string) {
			for (const line of chunk.split('\n')) {
				if (line.trim() !== '') sink.write(`${formatLine(line)}\n`);
			}
		},
	};
}
