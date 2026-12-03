import { notFound } from 'next/navigation';
import { source } from '@/lib/docs/source';

/** The YAML frontmatter at the start of an MDX file; the title goes in a heading instead. */
const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;

/**
 * The Markdown of a docs page (`/llms.mdx/<locale>/docs/<slug>`), for its
 * "Copy Markdown" button: its MDX source without the frontmatter, under its
 * title. The proxy skips it: the path has a dot.
 */
export async function GET(_request: Request, { params }: RouteContext<'/llms.mdx/[lang]/docs/[[...slug]]'>) {
	const { lang, slug } = await params;
	const page = source.getPage(slug, lang);
	if (!page) notFound();

	const mdx = await page.data.getText('raw');
	return new Response(`# ${page.data.title}\n\n${mdx.replace(FRONTMATTER, '').trim()}\n`, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}

/** The Markdown of every docs page, prerendered in each locale. */
export function generateStaticParams() {
	return source.generateParams();
}
