'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/segmented-control';
import type { McpLabels, McpScenario } from '../types';
import { MCP_CLIENT_NAMES, McpClientIcon } from './mcp-client-icon';
import { McpStage } from './mcp-stage';

interface McpDemoProps {
	readonly labels: McpLabels;
	readonly scenarios: readonly [McpScenario, ...McpScenario[]];
}

/** A few requests to try: each shows its conversation and the draft it leaves. */
export function McpDemo({ labels, scenarios }: McpDemoProps) {
	const [selected, setSelected] = useState<McpScenario['id']>(scenarios[0].id);
	const scenario = scenarios.find(item => item.id === selected) ?? scenarios[0];

	return (
		<>
			<div className='mb-3.5 max-w-full overflow-x-auto'>
				<SegmentedControl
					label={labels.selector}
					onChange={setSelected}
					options={scenarios.map(item => ({
						label: (
							<span className='flex items-center gap-2'>
								<span className='grid size-5 place-items-center rounded-full bg-white'>
									<McpClientIcon className='size-3.5' client={item.client} />
								</span>
								{MCP_CLIENT_NAMES[item.client]}
							</span>
						),
						value: item.id,
					}))}
					value={selected}
				/>
			</div>
			<div className='rounded-[28px] bg-peach p-4 sm:p-8'>
				<McpStage key={scenario.id} labels={labels} scenario={scenario} />
			</div>
		</>
	);
}
