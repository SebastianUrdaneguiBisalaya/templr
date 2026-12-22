import { GoDark, GoLight, Python, TypeScript } from '@ridemountainpig/svgl-react';
import { PlugIcon, ServerIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The icon of a docs page or folder, from the `icon` of its frontmatter or
 * `meta.json`: the logos of the SDK languages, from SVGL, a plug for MCP and a server for self-hosting.
 *
 * @param name - The icon name: `typescript`, `python`, `go`, `mcp` or `server`.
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
		case 'server':
			return <ServerIcon />;
		default:
			return undefined;
	}
}
