import type { ReactNode } from 'react';

/** Comments, strings, keywords and called functions of the snippets, in one pass. */
const TOKENS = /(?<comment>(?:\/\/|#) .*)|(?<string>"[^"\n]*"|'[^'\n]*')|(?<keyword>\b(?:import|from|const|await|new|map|curl)\b)|(?<call>\b[A-Za-z_]\w*(?=\())/g;

/** The colors of the code of the design. */
const COLORS = { call: 'text-[#1e5bd8]', comment: 'text-[#a3a39a]', keyword: 'text-[#7a3ff2]', string: 'text-[#0e8a55]' } as const;

/**
 * Colors a snippet of the landing page. It only knows what those snippets use.
 *
 * @param code - The source of the snippet.
 */
export function highlight(code: string): readonly ReactNode[] {
	const nodes: ReactNode[] = [];
	let end = 0;
	for (const match of code.matchAll(TOKENS)) {
		const kind = (['comment', 'string', 'keyword', 'call'] as const).find(name => match.groups?.[name] !== undefined);
		if (!kind) continue;
		nodes.push(code.slice(end, match.index));
		nodes.push(
			<span className={COLORS[kind]} key={match.index}>
				{match[0]}
			</span>
		);
		end = match.index + match[0].length;
	}
	nodes.push(code.slice(end));
	return nodes;
}
