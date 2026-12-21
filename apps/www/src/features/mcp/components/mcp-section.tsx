import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import type { McpLabels, McpScenario } from '../types';
import { McpDemo } from './mcp-demo';
import { McpSteps } from './mcp-steps';

/** The MCP section: what an AI client does in a workspace, and where the person comes in. */
export async function McpSection() {
	const t = await getT();

	const labels: McpLabels = {
		client: t('landing.mcp.demo.client'),
		composer: { claude: t('landing.mcp.demo.composer.claude'), codex: t('landing.mcp.demo.composer.codex'), gemini: t('landing.mcp.demo.composer.gemini') },
		connected: t('landing.mcp.demo.connected'),
		draft: t('landing.mcp.demo.draft'),
		footer: 'Acme Inc.',
		open: t('landing.mcp.demo.open'),
		selector: t('landing.mcp.demo.selector'),
		unsubscribe: t('landing.mcp.demo.unsubscribe'),
	};

	const scenarios: readonly [McpScenario, ...McpScenario[]] = [
		{
			ask: t('landing.mcp.welcome.ask'),
			calls: [
				{ result: t('landing.mcp.results.context'), tool: 'get_workspace_context' },
				{ result: t('landing.mcp.results.assets'), tool: 'list_assets' },
				{ result: t('landing.mcp.results.created'), tool: 'create_template' },
				{ result: t('landing.mcp.results.rendered'), tool: 'preview_template' },
			],
			email: {
				body: t('landing.mcp.welcome.body'),
				cta: t('landing.mcp.welcome.cta'),
				heading: t('landing.mcp.welcome.heading'),
				name: t('landing.mcp.welcome.name'),
				// Not translated: a variable of the template, which i18next would otherwise fill in.
				variable: '{{firstName}}',
			},
			client: 'claude',
			id: 'welcome',
			reply: t('landing.mcp.welcome.reply'),
		},
		{
			ask: t('landing.mcp.change.ask'),
			calls: [
				{ result: t('landing.mcp.results.found'), tool: 'list_templates' },
				{ result: t('landing.mcp.results.read'), tool: 'get_template' },
				{ result: t('landing.mcp.results.updated'), tool: 'update_template' },
				{ result: t('landing.mcp.results.rendered'), tool: 'preview_template' },
			],
			email: { body: t('landing.mcp.change.body'), cta: t('landing.mcp.change.cta'), heading: t('landing.mcp.change.heading'), name: t('landing.mcp.change.name') },
			client: 'codex',
			id: 'change',
			reply: t('landing.mcp.change.reply'),
		},
		{
			ask: t('landing.mcp.photo.ask'),
			calls: [
				{ result: t('landing.mcp.results.context'), tool: 'get_workspace_context' },
				{ result: t('landing.mcp.results.uploaded'), tool: 'upload_asset' },
				{ result: t('landing.mcp.results.described'), tool: 'describe_assets' },
				{ result: t('landing.mcp.results.created'), tool: 'create_template' },
			],
			email: { body: t('landing.mcp.photo.body'), cta: t('landing.mcp.photo.cta'), heading: t('landing.mcp.photo.heading'), name: t('landing.mcp.photo.name') },
			client: 'gemini',
			id: 'photo',
			reply: t('landing.mcp.photo.reply'),
		},
	];

	return (
		<section id='mcp' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.mcp.title')} <span className='text-muted'>{t('landing.mcp.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.mcp.description')}</p>}
				/>
				<McpDemo labels={labels} scenarios={scenarios} />
				<McpSteps />
			</Container>
		</section>
	);
}
