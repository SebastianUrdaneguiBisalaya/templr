'use client';

import { CodeBlock, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from '@templr/ui/components/code-block';

interface InstallTerminalProps {
	/** The comment that asks to fill in `.env` before starting. */
	readonly editComment: string;
}

/** The commands that install a self-hosted instance, as the README gives them. */
export function InstallTerminal({ editComment }: InstallTerminalProps) {
	const commands = `git clone https://github.com/SebastianUrdaneguiBisalaya/templr.git
cd templr
cp .env.example .env
# ${editComment}
docker compose up -d --build`;

	return (
		<CodeBlock size='sm'>
			<CodeBlockHeader>
				<CodeBlockTitle>Terminal</CodeBlockTitle>
				<CodeBlockCopyButton className='ml-auto' value={commands} />
			</CodeBlockHeader>
			<CodeBlockContent>{commands}</CodeBlockContent>
		</CodeBlock>
	);
}
