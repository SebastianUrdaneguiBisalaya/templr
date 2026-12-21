'use client';

import { ClaudeAI, CodexLight, Docker, Gemini } from '@ridemountainpig/svgl-react';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { docsUrl, REPO_URL, SELF_HOSTING_DOCS_PATH } from '@/lib/site';

/** The button that shows it copied. */
type Copied = 'agent' | 'docker' | null;

/** How long a button shows that it copied, in milliseconds. */
const COPIED_MS = 2000;

/** The sections of the agent prompt, translated under `landing.selfHosting.server.agent`. */
const PROMPT_SECTIONS = ['goal', 'requirements', 'steps', 'rules', 'verify'] as const;

/**
 * Two buttons that copy how to install a self-hosted instance: the Docker
 * commands as the README gives them, and a Markdown prompt to paste in the
 * chat of a coding agent, which installs it for the user.
 */
export function InstallActions() {
	const { t } = useTranslation();
	const locale = useLocale();
	const [copied, setCopied] = useState<Copied>(null);

	useEffect(() => {
		if (copied === null) {
			return;
		}
		const timeout = setTimeout(() => setCopied(null), COPIED_MS);
		return () => clearTimeout(timeout);
	}, [copied]);

	const commands = `git clone ${REPO_URL}.git
cd templr
cp .env.example .env
# ${t('landing.selfHosting.server.editComment')}
docker compose up -d --build`;

	const copy = (kind: 'agent' | 'docker', text: string) => {
		navigator.clipboard
			.writeText(text)
			.then(() => setCopied(kind))
			.catch(() => setCopied(null)); // The clipboard is blocked: the button just does not show the copied state.
	};

	const copyAgentPrompt = () => {
		const sections = PROMPT_SECTIONS.map(section => t(`landing.selfHosting.server.agent.${section}`).replace('{commands}', commands));
		const docs = `${t('landing.selfHosting.server.agent.docs')}\n- README: ${REPO_URL}#readme\n- Docs: ${window.location.origin}${docsUrl(locale, SELF_HOSTING_DOCS_PATH)}`;
		copy('agent', [`# ${t('landing.selfHosting.server.agent.title')}`, ...sections, docs, t('landing.selfHosting.server.agent.report')].join('\n\n'));
	};

	const card =
		'h-auto flex-1 flex-col items-start justify-between gap-4 whitespace-normal border-ink/15 bg-white p-4 text-left hover:bg-white/70 dark:bg-white dark:text-neutral-900 dark:hover:bg-white/70';

	return (
		<div className='flex flex-col gap-2 sm:flex-row'>
			<Button className={card} onClick={() => copy('docker', commands)} type='button' variant='outline'>
				<span className='flex w-full items-center justify-between'>
					<Docker aria-hidden className='size-6' />
					{copied === 'docker' ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
				</span>
				<span className='grid gap-1'>
					<span className='text-sm font-medium'>{copied === 'docker' ? t('landing.selfHosting.server.copied') : t('landing.selfHosting.server.copyDocker')}</span>
					<span className='text-xs font-normal text-neutral-600'>{t('landing.selfHosting.server.dockerHint')}</span>
				</span>
			</Button>
			<Button className={card} onClick={copyAgentPrompt} type='button' variant='outline'>
				<span className='flex w-full items-center justify-between'>
					<span aria-hidden className='flex items-center -space-x-1.5'>
						<ClaudeAI className='size-6 rounded-full bg-white' />
						<CodexLight className='size-6 rounded-full bg-white' />
						<Gemini className='size-6 rounded-full bg-white' />
					</span>
					{copied === 'agent' ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
				</span>
				<span className='grid gap-1'>
					<span className='text-sm font-medium'>{copied === 'agent' ? t('landing.selfHosting.server.copied') : t('landing.selfHosting.server.copyAgent')}</span>
					<span className='text-xs font-normal text-neutral-600'>{t('landing.selfHosting.server.agentHint')}</span>
				</span>
			</Button>
			<span aria-live='polite' className='sr-only'>
				{copied === null ? '' : t('landing.selfHosting.server.copied')}
			</span>
		</div>
	);
}
