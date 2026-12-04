'use client';

import { CodeBlock, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from '@templr/ui/components/code-block';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@templr/ui/components/tabs';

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
		code: `client, err := templr.NewClient(apiKey, baseURL)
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

/** The render call and its answer, in the tabs and code blocks of the app. */
export function ApiPreview() {
	return (
		<div className='grid gap-3 p-3 lg:grid-cols-[1.6fr_1fr]'>
			<Tabs className='min-w-0' defaultValue='ts'>
				<TabsList>
					{SNIPPETS.map(snippet => (
						<TabsTrigger key={snippet.value} value={snippet.value}>
							{snippet.label}
						</TabsTrigger>
					))}
				</TabsList>
				{SNIPPETS.map(snippet => (
					<TabsContent key={snippet.value} value={snippet.value}>
						<CodeBlock className='h-44' size='sm'>
							<CodeBlockHeader>
								<CodeBlockTitle>{snippet.label}</CodeBlockTitle>
								<CodeBlockCopyButton className='ml-auto' value={snippet.code} />
							</CodeBlockHeader>
							<CodeBlockContent>{snippet.code}</CodeBlockContent>
						</CodeBlock>
					</TabsContent>
				))}
			</Tabs>
			<CodeBlock className='min-w-0 self-end lg:h-44' size='sm'>
				<CodeBlockHeader>
					<CodeBlockTitle>200 OK</CodeBlockTitle>
				</CodeBlockHeader>
				<CodeBlockContent>{RESPONSE}</CodeBlockContent>
			</CodeBlock>
		</div>
	);
}
