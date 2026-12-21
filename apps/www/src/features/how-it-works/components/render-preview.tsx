import { CodeBlock, CodeBlockContent, CodeBlockHeader, CodeBlockTitle } from '@templr/ui/components/code-block';
import { highlight } from '@/lib/highlight';

/** A call to the render route of the REST API and its answer. */
const EXAMPLE = `{
  "values": { "firstName": "John Doe" }
}

// 200 OK
{
  "html": "<!DOCTYPE html …",
  "text": "Your spring campaign …"
}`;

/** The render request, in the code block of the app. */
export function RenderPreview() {
	return (
		<CodeBlock className='border-0' size='sm'>
			<CodeBlockHeader>
				<CodeBlockTitle>POST /api/v1/templates/:id/render</CodeBlockTitle>
			</CodeBlockHeader>
			<CodeBlockContent>
				<span>{highlight(EXAMPLE, 'json')}</span>
			</CodeBlockContent>
		</CodeBlock>
	);
}
