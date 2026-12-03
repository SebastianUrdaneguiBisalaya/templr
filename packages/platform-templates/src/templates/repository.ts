/**
 * The stored platform templates, in PostgreSQL.
 *
 * @module
 */

import { db } from '@templr/database';
import { platformTemplates } from '@templr/database/schema';
import { eq } from 'drizzle-orm';
import type { PlatformTemplateRepository } from './service';

/** The {@link PlatformTemplateRepository} of the app's database. */
export const databasePlatformTemplateRepository: PlatformTemplateRepository = {
	async findByKey(key) {
		const [row] = await db.select({ document: platformTemplates.document, subject: platformTemplates.subject }).from(platformTemplates).where(eq(platformTemplates.key, key)).limit(1);
		return row;
	},
};
