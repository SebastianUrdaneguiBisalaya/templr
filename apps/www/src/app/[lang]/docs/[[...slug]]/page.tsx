import { DocsBody, DocsDescription, DocsPage, DocsTitle, MarkdownCopyButton } from 'fumadocs-ui/layouts/spacious/page';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { APIPage } from '@/lib/docs/api-page';
import { ApiVersionSelect } from '@/lib/docs/api-version-select';
import { getMDXComponents } from '@/lib/docs/mdx';
import { docsPageMetadata } from '@/lib/docs/metadata';
import { operationToc } from '@/lib/docs/openapi';
import { apiVersionLinks, sectionHome, source } from '@/lib/docs/source';
import { getLocale } from '@/lib/i18n';

/**
 * A docs page of the locale: an MDX page of `content/docs/<locale>/`, or an
 * API reference page generated from the OpenAPI document.
 */
export default async function DocsSlugPage({ params }: PageProps<'/[lang]/docs/[[...slug]]'>) {
	const { slug } = await params;
	const locale = await getLocale();
	const page = source.getPage(slug, locale);
	if (!page) {
		const home = sectionHome(slug, locale);
		if (home) redirect(home);
		notFound();
	}

	if (page.type === 'openapi') {
		return (
			<DocsPage toc={operationToc(page.data, locale)}>
				<DocsTitle>{page.data.title}</DocsTitle>
				<DocsDescription className='mb-0'>{page.data.description}</DocsDescription>
				{/* The version of the API, with the same line as the actions of the MDX pages. */}
				<div className='flex items-center gap-2 border-b pb-6'>
					<ApiVersionSelect current={page.slugs[2] ?? ''} label={locale === 'es' ? 'Versión de la API' : 'API version'} versions={apiVersionLinks(page.slugs, locale)} />
				</div>
				<DocsBody>
					<APIPage {...page.data.getOpenAPIPageProps()} />
				</DocsBody>
			</DocsPage>
		);
	}

	const MDX = page.data.body;

	return (
		<DocsPage full={page.data.full} toc={page.data.toc}>
			<DocsTitle>{page.data.title}</DocsTitle>
			<DocsDescription className='mb-0'>{page.data.description}</DocsDescription>
			{/* The page actions, with a line that separates the header from the content. */}
			<div className='flex items-center gap-2 border-b pb-6'>
				<MarkdownCopyButton markdownUrl={`/llms.mdx${page.url}`} />
			</div>
			<DocsBody>
				<MDX
					components={getMDXComponents({
						// Lets pages link to each other with relative file paths.
						a: createRelativeLink(source, page),
					})}
				/>
			</DocsBody>
		</DocsPage>
	);
}

/** Every docs page of the locale the `[lang]` layout prerenders. */
export function generateStaticParams({ params }: { readonly params: { readonly lang: string } }) {
	return source.getPages(params.lang).map(page => ({ slug: page.slugs }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/docs/[[...slug]]'>): Promise<Metadata> {
	const { slug } = await params;
	const locale = await getLocale();
	const page = source.getPage(slug, locale);
	// URLs without a page redirect (see the page) or are a 404.
	if (!page) return {};

	return docsPageMetadata(page, locale);
}
