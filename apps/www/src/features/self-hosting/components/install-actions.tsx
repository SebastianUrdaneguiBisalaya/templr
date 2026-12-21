'use client';

import { ClaudeAI, CodexDark, CodexLight, Docker, Gemini } from '@ridemountainpig/svgl-react';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { CheckIcon } from 'lucide-react';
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

	return (
		<div className='flex flex-col gap-2 sm:flex-row'>
			<Button className='flex-1 justify-start' onClick={() => copy('docker', commands)} size='lg' type='button' variant='outline'>
				<Docker aria-hidden className='size-5' />
				{copied === 'docker' ? t('landing.selfHosting.server.copied') : t('landing.selfHosting.server.copyDocker')}
				{copied === 'docker' ? <CheckIcon aria-hidden className='ml-auto' /> : null}
			</Button>
			<Button className='flex-1 justify-start' onClick={copyAgentPrompt} size='lg' type='button' variant='outline'>
				<span aria-hidden className='flex items-center -space-x-1.5'>
					<ClaudeAI className='size-5 rounded-full bg-background' />
					<CodexLight className='size-5 rounded-full bg-background dark:hidden' />
					<CodexDark className='hidden size-5 rounded-full bg-background dark:block' />
					<Gemini className='size-5 rounded-full bg-background' />
				</span>
				{copied === 'agent' ? t('landing.selfHosting.server.copied') : t('landing.selfHosting.server.copyAgent')}
				{copied === 'agent' ? <CheckIcon aria-hidden className='ml-auto' /> : null}
			</Button>
			<span aria-live='polite' className='sr-only'>
				{copied === null ? '' : t('landing.selfHosting.server.copied')}
			</span>
		</div>
	);
}
