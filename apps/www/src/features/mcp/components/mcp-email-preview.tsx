import type { McpLabels, McpScenario } from '../types';

interface McpEmailPreviewProps {
	readonly email: McpScenario['email'];
	readonly labels: McpLabels;
}

/** The draft the assistant leaves in Templr. */
export function McpEmailPreview({ email, labels }: McpEmailPreviewProps) {
	return (
		<div className='flex min-w-0 flex-col overflow-hidden rounded-[14px] border border-ink bg-wash'>
			<div className='flex justify-between gap-3 border-b border-line bg-white px-4 py-3 font-mono text-xs text-muted'>
				<span className='truncate'>Acme / {email.name}</span>
				<span>{labels.draft}</span>
			</div>
			<div className='p-6'>
				<div className='flex flex-col gap-3.5 rounded-lg bg-white px-6 py-6' data-mcp>
					<span className='border-b border-line pb-3.5 font-semibold'>acme</span>
					<div aria-hidden className='relative h-24 overflow-hidden rounded-lg bg-lilac'>
						<span className='absolute top-5 right-8 size-24 rounded-full bg-peach' />
					</div>
					<p className='text-[23px] leading-tight font-semibold tracking-[-0.03em]'>
						{email.heading} {email.variable && <span className='rounded-[5px] bg-butter px-1.5 font-mono text-[0.7em]'>{email.variable}</span>}
					</p>
					<p className='text-[13.5px] text-ink-soft'>{email.body}</p>
					<span className='self-start rounded-[7px] bg-ink px-4 py-2 text-[12.5px] text-white'>{email.cta}</span>
					<div className='flex justify-between border-t border-line pt-3 text-[10.5px] text-muted'>
						<span>{labels.footer}</span>
						<span>{labels.unsubscribe}</span>
					</div>
				</div>
			</div>
		</div>
	);
}
