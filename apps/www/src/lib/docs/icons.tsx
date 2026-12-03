import { GoDark, GoLight, Python, TypeScript } from '@ridemountainpig/svgl-react';
import type { ReactNode } from 'react';

/**
 * The icon of a docs page or folder, from the `icon` of its frontmatter or
 * `meta.json`: the logos of the SDK languages, from SVGL.
 *
 * @param name - The icon name: `typescript`, `python` or `go`.
 */
export function docsIcon(name: string | undefined): ReactNode {
	switch (name) {
		case 'typescript':
			return <TypeScript />;
		case 'python':
			return <Python />;
		case 'go':
			// The Go logo has a version for each theme.
			return (
				<>
					<GoLight className='dark:hidden' />
					<GoDark className='hidden dark:block' />
				</>
			);
		default:
			return undefined;
	}
}
