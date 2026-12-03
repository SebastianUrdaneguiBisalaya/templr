import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';

/**
 * The components the docs MDX pages render with: the Fumadocs defaults
 * (headings, code blocks, callouts, cards...) plus `components`.
 *
 * @param components - Extra or replaced components.
 */
export function getMDXComponents(components?: MDXComponents) {
	return {
		...defaultMdxComponents,
		...components,
	} satisfies MDXComponents;
}

/** The MDX components hook name Fumadocs MDX looks for. */
export const useMDXComponents = getMDXComponents;

declare global {
	/** The components every docs MDX page can use. */
	type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
