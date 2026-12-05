import { getT } from '@/lib/i18n';

/** From connecting an AI client to publishing; the last step, the person's, stands out. */
export async function McpSteps() {
	const t = await getT();
	const steps = [
		{ label: t('landing.mcp.steps.connect.label'), text: t('landing.mcp.steps.connect.text'), title: t('landing.mcp.steps.connect.title') },
		{ label: t('landing.mcp.steps.context.label'), text: t('landing.mcp.steps.context.text'), title: t('landing.mcp.steps.context.title') },
		{ label: t('landing.mcp.steps.draft.label'), text: t('landing.mcp.steps.draft.text'), title: t('landing.mcp.steps.draft.title') },
		{ label: t('landing.mcp.steps.publish.label'), text: t('landing.mcp.steps.publish.text'), title: t('landing.mcp.steps.publish.title') },
	];

	return (
		<ol className='mt-3.5 grid gap-px overflow-hidden rounded-[22px] border border-line-strong bg-line-strong sm:grid-cols-2 lg:grid-cols-4'>
			{steps.map((step, index) => (
				<li className={`p-6 ${index === steps.length - 1 ? 'bg-butter' : 'bg-paper'}`} key={step.label}>
					<span className='font-mono text-xs text-ink-soft'>
						0{index + 1} · {step.label}
					</span>
					<h3 className='mt-2.5 font-medium'>{step.title}</h3>
					<p className='text-[13.5px] text-ink-soft'>{step.text}</p>
				</li>
			))}
		</ol>
	);
}
