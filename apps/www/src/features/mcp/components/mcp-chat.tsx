import type { McpLabels, McpScenario } from '../types';

interface McpChatProps {
	readonly labels: McpLabels;
	readonly scenario: McpScenario;
}

/** The conversation in the AI client: the request, the tools it calls and its answer. */
export function McpChat({ labels, scenario }: McpChatProps) {
	return (
		<div className='flex min-w-0 flex-col rounded-[14px] border border-ink bg-white'>
			<div className='flex justify-between gap-3 border-b border-line px-4 py-3 font-mono text-xs text-muted'>
				<span>{labels.client}</span>
				<span className='flex items-center gap-1.5'>
					<span aria-hidden className='size-1.5 rounded-full bg-emerald-500' />
					{labels.connected}
				</span>
			</div>
			<div className='flex flex-col gap-3.5 p-5 text-sm'>
				<p className='max-w-[85%] self-end rounded-[14px] rounded-br-[3px] bg-wash px-4 py-3' data-mcp>
					{scenario.ask}
				</p>
				<ul className='divide-y divide-dashed divide-line rounded-[10px] border border-line px-3.5 font-mono text-xs'>
					{scenario.calls.map(call => (
						<li className='flex flex-wrap justify-between gap-x-3 gap-y-1 py-2.5' data-mcp key={call.tool}>
							<span>→ {call.tool}</span>
							<span className='text-muted'>{call.result}</span>
						</li>
					))}
				</ul>
				<p className='max-w-[90%]' data-mcp>
					{scenario.reply}
				</p>
				<span className='self-start rounded-md bg-butter px-2.5 py-1.5 font-mono text-xs' data-mcp>
					{labels.open} →
				</span>
			</div>
		</div>
	);
}
