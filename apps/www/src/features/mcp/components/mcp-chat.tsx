import { ArrowUpIcon, PlusIcon } from 'lucide-react';
import type { McpClient, McpLabels, McpScenario } from '../types';
import { MCP_CLIENT_NAMES, McpClientIcon } from './mcp-client-icon';

interface McpChatProps {
	readonly labels: McpLabels;
	readonly scenario: McpScenario;
}

/** How a client draws its chat: the name and the classes of each part, so each one is told apart at a glance. */
interface ClientLook {
	/** The message box. */
	readonly composer: string;
	readonly frame: string;
	/** The button that opens the draft. */
	readonly open: string;
	/** The answer of the assistant. */
	readonly reply: string;
	/** The send button. */
	readonly send: string;
	/** What goes before the name of a tool. */
	readonly toolPrefix: string;
	/** The tool calls: a list, or chips. */
	readonly tools: string;
	/** The message of the person. */
	readonly user: string;
}

/** Claude: ivory, rectangular corners, a serif answer and the clay accent. Codex: white, round and black. Gemini: soft blue, very round and chips. */
const LOOKS: Readonly<Record<McpClient, ClientLook>> = {
	claude: {
		composer: 'rounded-[10px] border border-[#d9d7cc] bg-white',
		frame: 'rounded-[10px] bg-[#faf9f5]',
		open: 'rounded-md bg-[#d97757] text-white',
		reply: 'font-serif text-lg leading-relaxed text-[#1f1e1d]',
		send: 'rounded-[7px] bg-[#d97757] text-white',
		toolPrefix: '→',
		tools: 'rounded-lg border border-[#e0ded3] bg-white',
		user: 'rounded-lg bg-[#f0eee6]',
	},
	codex: {
		composer: 'rounded-full border border-[#e3e3e3] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.05)]',
		frame: 'rounded-[20px] bg-white',
		open: 'rounded-full bg-[#0d0d0d] text-white',
		reply: 'text-[15.5px] leading-relaxed text-[#0d0d0d]',
		send: 'rounded-full bg-[#0d0d0d] text-white',
		toolPrefix: '$',
		tools: 'rounded-2xl bg-[#f7f7f8]',
		user: 'rounded-[22px] bg-[#f4f4f4] px-[18px]',
	},
	gemini: {
		composer: 'rounded-full bg-[#f0f4f9]',
		frame: 'rounded-[28px] bg-[#f8fafd]',
		open: 'rounded-full bg-[#d3e3fd] text-[#041e49]',
		reply: 'text-base leading-relaxed text-[#1f1f1f]',
		send: 'rounded-full bg-[#d3e3fd] text-[#041e49]',
		toolPrefix: '',
		tools: 'gap-2',
		user: 'rounded-[24px_24px_6px_24px] bg-[#e9eef6] px-[18px]',
	},
};

/** The conversation in the AI client: the request, the tools it calls and its answer, drawn like that client. */
export function McpChat({ labels, scenario }: McpChatProps) {
	const look = LOOKS[scenario.client];
	const chips = scenario.client === 'gemini';

	return (
		<div className={`flex min-w-0 flex-col border border-ink ${look.frame}`}>
			<div className='flex items-center gap-2.5 border-b border-black/10 px-4 py-3 text-[13px]'>
				<McpClientIcon className='size-5' client={scenario.client} />
				<span className='font-medium'>{MCP_CLIENT_NAMES[scenario.client]}</span>
				<span className='ml-auto flex items-center gap-1.5 font-mono text-xs text-muted'>
					<span aria-hidden className='size-1.5 rounded-full bg-emerald-500' />
					{labels.connected}
				</span>
			</div>
			<div className='flex flex-1 flex-col gap-3.5 p-5 text-sm'>
				<p className={`max-w-[85%] self-end px-3.5 py-3 text-[15px] leading-normal ${look.user}`} data-mcp>
					{scenario.ask}
				</p>
				<ul className={`flex font-mono text-xs ${chips ? 'flex-wrap' : 'flex-col divide-y divide-dashed divide-black/10 px-3.5'} ${look.tools}`}>
					{scenario.calls.map(call => (
						<li className={chips ? 'rounded-full bg-[#e9eef6] px-3 py-1.5' : 'flex flex-wrap justify-between gap-x-3 gap-y-1 py-2.5'} data-mcp key={call.tool}>
							<span>
								{look.toolPrefix} {call.tool}
							</span>
							{!chips && <span className='text-muted'>{call.result}</span>}
						</li>
					))}
				</ul>
				<p className={`max-w-[92%] ${look.reply}`} data-mcp>
					{scenario.reply}
				</p>
				<span className={`self-start px-3 py-1.5 font-mono text-xs ${look.open}`} data-mcp>
					{labels.open} →
				</span>
			</div>
			<div className={`mx-4 mb-4 flex items-center gap-3 px-3.5 py-2.5 text-sm text-muted ${look.composer}`}>
				{scenario.client === 'codex' && <PlusIcon aria-hidden className='size-4' />}
				<span>{labels.composer[scenario.client]}</span>
				<span className={`ml-auto grid size-7 place-items-center ${look.send}`}>
					<ArrowUpIcon aria-hidden className='size-4' />
				</span>
			</div>
		</div>
	);
}
