import type { ReactNode } from 'react';

interface RichTextProps {
	/** Plain text; what is between backticks is shown as code. */
	readonly text: string;
}

/** Text of a legal document, with the parts between backticks shown as code. */
export function RichText({ text }: RichTextProps) {
	let offset = 0;
	const parts: ReactNode[] = text.split('`').map((part, position) => {
		const key = `${offset}`;
		offset += part.length + 1;
		return position % 2 === 1 ? (
			<code className='rounded-md bg-wash px-1.5 py-0.5 font-mono text-[0.88em] text-ink' key={key}>
				{part}
			</code>
		) : (
			part
		);
	});
	return <>{parts}</>;
}
