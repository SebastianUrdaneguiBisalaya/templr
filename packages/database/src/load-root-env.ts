/**
 * Loads the monorepo's root `.env` when a database script runs from this
 * package (e.g. `bun run --filter @templr/database db:migrate:deploy`): Bun
 * only reads the `.env` of the current directory. Inside Docker there is no
 * such file and the variables come from `env_file`, so nothing is loaded.
 * Variables already set keep their value.
 *
 * Import it first, before anything that reads `process.env` (e.g. `./env`).
 *
 * @module
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootEnvFile = resolve(import.meta.dir, '../../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
