'use client';

import { CodeBlock, CodeBlockContent, CodeBlockCopyButton } from '@templr/ui/components/code-block';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import { useState } from 'react';
import { highlight } from '../highlight';

/** The same render call with each SDK, as their READMEs write it, and over plain HTTP. */
const SNIPPETS = [
	{
		code: `import { Templr } from '@templr/sdk';

const templr = new Templr({ apiKey, baseUrl });
const email = await templr.templates.render(templateId, {
  values: { firstName: 'John Doe' },
});`,
		label: 'TypeScript',
		value: 'ts',
	},
	{
		code: `from templr import Templr

client = Templr(api_key=api_key, base_url=base_url)
email = client.templates.render(
    template_id, values={"firstName": "John Doe"}
)`,
		label: 'Python',
		value: 'py',
	},
	{
		code: `import templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"

client, err := templr.NewClient(apiKey, baseURL)
email, err := client.Templates.Render(ctx, templateID,
    &templr.RenderParams{
        Values: map[string]string{"firstName": "John Doe"},
    })`,
		label: 'Go',
		value: 'go',
	},
	{
		code: `curl -X POST "$TEMPLR_URL/api/v1/templates/$ID/render" \\
  -H "Authorization: Bearer $TEMPLR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"values":{"firstName":"John Doe"}}'`,
		label: 'cURL',
		value: 'curl',
	},
] as const;

const RESPONSE = `{
  "html": "<!DOCTYPE html …",
  "text": "Hi John Doe, …"
}`;

/** The render call and its answer: a window with a tab per language, as the design draws it. */
export function ApiPreview() {
	const [language, setLanguage] = useState<string>(SNIPPETS[0].value);
	const current = SNIPPETS.find(snippet => snippet.value === language) ?? SNIPPETS[0];

	return (
		<Tabs className='gap-0' onValueChange={value => setLanguage(String(value))} value={language}>
			<div className='flex items-center gap-2 border-b px-2.5 py-2'>
				<TabsList className='gap-0.5 bg-transparent p-0'>
					{SNIPPETS.map(snippet => (
						<TabsTrigger className='px-2.5 font-mono text-[11px] data-active:bg-muted data-active:shadow-none!' key={snippet.value} value={snippet.value}>
							{snippet.label}
						</TabsTrigger>
					))}
				</TabsList>
				<CodeBlockCopyButton className='ml-auto' value={current.code} />
			</div>
			{SNIPPETS.map(snippet => (
				<TabsContent key={snippet.value} value={snippet.value}>
					<CodeBlock className='min-h-48 rounded-none border-0' size='sm'>
						<CodeBlockContent className='px-4.5 py-4'>
							<span>{highlight(snippet.code)}</span>
						</CodeBlockContent>
					</CodeBlock>
				</TabsContent>
			))}
			<div className='grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 border-t border-dashed px-4.5 py-3.5'>
				<span className='flex items-center gap-1.5 pt-1 font-mono text-[11px]'>
					<span aria-hidden className='size-1.5 rounded-full bg-emerald-500' />
					200
				</span>
				<CodeBlock className='rounded-none border-0' size='sm'>
					<CodeBlockContent className='p-0'>
						<span>{highlight(RESPONSE)}</span>
					</CodeBlockContent>
				</CodeBlock>
			</div>
		</Tabs>
	);
}
