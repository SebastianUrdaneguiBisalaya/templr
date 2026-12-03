import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/docs/source';

/** The search of the docs dialog, per locale; the default tokenizer handles English and Spanish. */
export const { GET } = createFromSource(source);
