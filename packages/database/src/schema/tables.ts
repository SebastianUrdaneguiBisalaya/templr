/**
 * Every table of the database: the schema drizzle-kit generates the
 * migrations from. The app uses `index.ts` instead, where the soft-deletable
 * tables are replaced by their live views.
 *
 * @module
 */

export * from './assets';
export * from './audit';
export * from './auth';
export * from './billing';
export * from './brand-kits';
export * from './components';
export * from './platform-templates';
export * from './template-versions';
export * from './templates';
export * from './workspaces';
