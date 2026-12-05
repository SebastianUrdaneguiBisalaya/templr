'use client';

import { useTranslation } from '@templr/i18n/react';
import { Field, FieldDescription, FieldLabel } from '@templr/ui/components/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@templr/ui/components/input-group';
import { toast } from '@templr/ui/components/toast';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { useId, useState } from 'react';

/** How long the copy button shows the check. */
const COPIED_MS = 2000;

interface McpUrlFieldProps {
	/** The setup guide in the docs. */
	readonly docsUrl: string;
	/** The MCP server URL of this instance. */
	readonly url: string;
}

/** The MCP server URL, read only, with a copy button and a link to the setup guide. */
export function McpUrlField({ docsUrl, url }: McpUrlFieldProps) {
	const { t } = useTranslation();
	const id = useId();
	const [copied, setCopied] = useState(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			setCopied(true);
			setTimeout(() => setCopied(false), COPIED_MS);
		} catch {
			toast.add({ title: t('settings.mcp.copyFailed'), type: 'error' });
		}
	}

	return (
		<Field>
			<FieldLabel htmlFor={id}>{t('settings.mcp.url')}</FieldLabel>
			<InputGroup>
				<InputGroupInput className='font-mono' id={id} onFocus={event => event.target.select()} readOnly value={url} />
				<InputGroupAddon align='inline-end'>
					<InputGroupButton aria-label={t('settings.mcp.copy')} onClick={() => void copy()} size='icon-xs'>
						{copied ? <CheckIcon /> : <CopyIcon />}
					</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>
			<FieldDescription>
				<a href={docsUrl} rel='noreferrer' target='_blank'>
					{t('settings.mcp.guide')}
				</a>
			</FieldDescription>
		</Field>
	);
}
