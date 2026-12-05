import { GoDark, GoLight, Python, TypeScript } from '@ridemountainpig/svgl-react';
import { PlugIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The icon of a docs page or folder, from the `icon` of its frontmatter or
 * `meta.json`: the logos of the SDK languages, from SVGL, and a plug for MCP.
 *
 * @param name - The icon name: `typescript`, `python`, `go` or `mcp`.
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
		case 'mcp':
			return <PlugIcon />;
		default:
			return undefined;
	}
}
