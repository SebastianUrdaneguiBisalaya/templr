'use client';

import './component-block.css';
import { useTranslation } from '@templr/i18n/react';
import { SocialNode } from '@templr/render/extensions';
import { SOCIAL_NETWORKS, type SocialAttributes, socialAttributesSchema, socialIconGap, socialIconPath } from '@templr/templates/schemas';
import { type NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { Share2Icon } from 'lucide-react';
import { useTemplateBrand } from './brand-context';

/** The attributes of a social block, or the defaults when they are not valid. */
export function readSocialAttributes(attrs: NodeViewProps['node']['attrs']): SocialAttributes {
	const parsed = socialAttributesSchema.safeParse(attrs);
	return parsed.success ? parsed.data : socialAttributesSchema.parse({});
}

/** The attributes a copied social block holds in its HTML, or `null` when there are none. */
function readCopiedAttributes(element: HTMLElement): SocialAttributes | null {
	try {
		const parsed = socialAttributesSchema.safeParse(JSON.parse(element.getAttribute('data-social') ?? ''));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

/** A social block in the canvas: its icons as in the email, or a hint while it has no link. */
function SocialBlockView({ node }: NodeViewProps) {
	const { t } = useTranslation();
	const { brand } = useTemplateBrand();
	const attributes = readSocialAttributes(node.attrs);
	const { alignment, size, style } = attributes;
	const links = attributes.brandLinks ? brand.socialLinks : attributes.links;

	return (
		<NodeViewWrapper className='component-block' contentEditable={false}>
			<span className='component-block-label'>
				<Share2Icon aria-hidden size={12} />
				{t('templates.editor.social.label')}
			</span>
			{links.length === 0 ? (
				<p className='p-4 text-sm text-muted-foreground'>{t('templates.editor.social.empty')}</p>
			) : (
				<div
					className='flex flex-wrap px-2 py-3'
					style={{ columnGap: socialIconGap(size) * 2, rowGap: socialIconGap(size), justifyContent: alignment === 'left' ? 'flex-start' : alignment === 'right' ? 'flex-end' : 'center' }}
				>
					{links
						.map((link, position) => ({ ...link, id: `${position}-${link.network}` }))
						.map(link => (
							// biome-ignore lint/performance/noImgElement: the icons are shown as the email shows them, from the instance's static files.
							<img
								alt={SOCIAL_NETWORKS[link.network]}
								className={link.url === '' ? 'opacity-40' : undefined}
								height={size}
								// Links may repeat a network, so the position is part of the key.
								key={link.id}
								src={socialIconPath(link.network, style)}
								width={size}
							/>
						))}
				</div>
			)}
		</NodeViewWrapper>
	);
}

/**
 * The social block of the editor: the shared {@link SocialNode} (same name,
 * attributes and output as the server), shown with its icons. A link without
 * a URL yet is shown faded; the email leaves it out. Its networks, links,
 * icon style, size and alignment are edited in the Properties tab.
 */
export const SocialBlock = SocialNode.extend({
	// Read back from the HTML the node renders, so a copied block pastes with its links.
	addAttributes() {
		const defaults = socialAttributesSchema.parse({});
		return {
			alignment: { default: defaults.alignment, parseHTML: element => readCopiedAttributes(element)?.alignment ?? defaults.alignment },
			brandLinks: { default: defaults.brandLinks, parseHTML: element => readCopiedAttributes(element)?.brandLinks ?? defaults.brandLinks },
			links: { default: defaults.links, parseHTML: element => readCopiedAttributes(element)?.links ?? defaults.links },
			size: { default: defaults.size, parseHTML: element => readCopiedAttributes(element)?.size ?? defaults.size },
			style: { default: defaults.style, parseHTML: element => readCopiedAttributes(element)?.style ?? defaults.style },
		};
	},
	addNodeView() {
		return ReactNodeViewRenderer(SocialBlockView);
	},
	renderHTML({ node }) {
		return ['div', { 'data-social': JSON.stringify(readSocialAttributes(node.attrs)) }];
	},
});
