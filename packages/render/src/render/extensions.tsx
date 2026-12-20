/**
 * The editor extensions that define which nodes a template document may
 * contain and how each one renders to React Email. The same set is used to
 * validate, edit and render documents, so they never drift apart.
 *
 * @module
 */

import { EmailNode } from '@react-email/editor/core';
import { StarterKit } from '@react-email/editor/extensions';
import { EmailTheming } from '@react-email/editor/plugins';
import type { Extensions } from '@tiptap/core';
import { Container, Img, Link } from 'react-email';
import { z } from 'zod';
import type { TemplateBrand } from './brand';
import { COMPONENT_NODE_TYPE, CONTAINER_BLOCK_NODE_TYPE, DEFAULT_CONTAINER_BLOCK_WIDTH, DEFAULT_SPACER_HEIGHT, HTML_NODE_TYPE, SPACER_NODE_TYPE, spacerHeightSchema } from './document';
import { SOCIAL_NETWORKS, SOCIAL_NODE_TYPE, type SocialLink, socialAttributesSchema, socialIconGap, socialIconPath } from './social';
import type { TemplateValues } from './values';

/** An image size: the inspector writes a number, other sources text. */
const imageSizeSchema = z
	.union([z.string(), z.number().transform(String)])
	.transform(size => (size === '' ? 'auto' : size))
	.default('auto');

const imageAttributesSchema = z.object({
	alignment: z.enum(['left', 'center', 'right']).catch('center'),
	alt: z.string().default(''),
	height: imageSizeSchema,
	href: z.string().nullable().default(null),
	src: z.string().default(''),
	style: z.string().default(''),
	width: imageSizeSchema,
});

/**
 * Parses an inline CSS string, such as the `style` attribute the inspector
 * writes (`border-radius:32px;padding-top:8px`), into a React style object
 * with camelCase properties. Semicolons inside parentheses (e.g. `url(...)`)
 * do not split declarations; declarations without a value are skipped.
 *
 * @param css - The inline CSS.
 */
export function inlineStyleToObject(css: string): Record<string, string> {
	const declarations: string[] = [];
	let current = '';
	let depth = 0;
	for (const char of css) {
		if (char === '(') depth += 1;
		if (char === ')') depth -= 1;
		if (char === ';' && depth === 0) {
			declarations.push(current);
			current = '';
		} else current += char;
	}
	declarations.push(current);
	const style: Record<string, string> = {};
	for (const declaration of declarations) {
		const separator = declaration.indexOf(':');
		if (separator === -1) continue;
		const property = declaration.slice(0, separator).trim();
		const value = declaration.slice(separator + 1).trim();
		if (property === '' || value === '') continue;
		style[property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
	}
	return style;
}

/**
 * The margins that place a block image (`display: block`, as `Img` renders it)
 * at its alignment; email clients that ignore them (Outlook) use the cell's
 * `align` instead.
 */
const IMAGE_ALIGNMENT_MARGINS = {
	center: { marginLeft: 'auto', marginRight: 'auto' },
	left: {},
	right: { marginLeft: 'auto', marginRight: '0' },
} as const;

const variableAttributesSchema = z.object({
	fallback: z.string().nullable().default(null),
	key: z.string().min(1),
});

/**
 * An image block. `@react-email/editor` only exposes its image node through a
 * React hook (`useEditorImage`), which cannot run on the server, so this node
 * mirrors its name, attributes and output. Unlike that node, it also renders
 * the styles set in the inspector (its `style` attribute: border radius,
 * border, padding) over the theme's, as the other blocks do, and its
 * alignment (left, center or right, set in the inspector) in a full-width
 * one-cell table, which email clients (Outlook included) keep.
 */
export const ImageNode = EmailNode.create({
	addAttributes() {
		return {
			alignment: { default: 'center' },
			alt: { default: '' },
			height: { default: 'auto' },
			href: { default: null },
			src: { default: '' },
			width: { default: 'auto' },
		};
	},
	atom: true,
	draggable: true,
	group: 'block',
	name: 'image',
	parseHTML() {
		return [{ tag: 'img[src]' }];
	},
	renderHTML({ HTMLAttributes }) {
		return ['img', HTMLAttributes];
	},
	renderToReactEmail: ({ node, style }) => {
		const attributes = imageAttributesSchema.parse(node.attrs ?? {});
		const image = (
			<Img
				alt={attributes.alt}
				height={attributes.height === 'auto' ? undefined : attributes.height}
				src={attributes.src}
				style={{ ...style, ...IMAGE_ALIGNMENT_MARGINS[attributes.alignment], ...inlineStyleToObject(attributes.style) }}
				width={attributes.width === 'auto' ? undefined : attributes.width}
			/>
		);
		return (
			<table border={0} cellPadding={0} cellSpacing={0} role='presentation' width='100%'>
				<tbody>
					<tr>
						<td align={attributes.alignment}>{attributes.href === null ? image : <Link href={attributes.href}>{image}</Link>}</td>
					</tr>
				</tbody>
			</table>
		);
	},
});

/**
 * Creates the inline variable node, rendered with the given values. A variable
 * without a value renders its fallback, or nothing when it has none. Values are
 * rendered as text, so any HTML in them is escaped.
 *
 * @param values - The values for the template variables, by key.
 */
export function createVariableNode(values: TemplateValues) {
	return EmailNode.create({
		addAttributes() {
			return {
				fallback: { default: null },
				key: { default: '' },
			};
		},
		atom: true,
		group: 'inline',
		inline: true,
		name: 'variable',
		parseHTML() {
			return [{ tag: 'span[data-variable]' }];
		},
		renderHTML({ node }) {
			const attributes = variableAttributesSchema.parse(node.attrs);
			const fallback = attributes.fallback === null ? {} : { 'data-fallback': attributes.fallback };
			return ['span', { 'data-variable': attributes.key, ...fallback }, `{{${attributes.key}}}`];
		},
		renderToReactEmail: ({ node }) => {
			const attributes = variableAttributesSchema.parse(node.attrs ?? {});
			const value = Object.hasOwn(values, attributes.key) ? values[attributes.key] : undefined;
			return value ?? attributes.fallback ?? '';
		},
	});
}

/**
 * A reusable component block: references a component of the workspace by
 * `componentId` instead of holding a copy, so editing the component updates
 * the drafts that use it. Its content is not part of the template document;
 * here it renders nothing, as a missing component does.
 */
export const ComponentNode = EmailNode.create({
	addAttributes() {
		return {
			componentId: { default: null },
		};
	},
	atom: true,
	draggable: true,
	group: 'block',
	name: COMPONENT_NODE_TYPE,
	parseHTML() {
		return [{ tag: 'div[data-component]' }];
	},
	renderHTML({ node }) {
		const componentId = node.attrs.componentId;
		return ['div', { 'data-component': typeof componentId === 'string' ? componentId : '' }];
	},
	renderToReactEmail: () => null,
});

const htmlAttributesSchema = z.object({
	html: z.string().default(''),
});

/**
 * An HTML block: HTML (with its CSS) the user pastes, rendered as-is in the
 * email. It holds the HTML in its `html` attribute; `renderTemplate` sanitizes
 * it before rendering, so this node never sees unsafe HTML.
 */
export const HtmlNode = EmailNode.create({
	addAttributes() {
		return {
			html: { default: '' },
		};
	},
	atom: true,
	draggable: true,
	group: 'block',
	name: HTML_NODE_TYPE,
	parseHTML() {
		return [{ tag: 'div[data-html-block]' }];
	},
	renderHTML({ node }) {
		const html = node.attrs.html;
		return ['div', { 'data-html': typeof html === 'string' ? html : '', 'data-html-block': '' }];
	},
	renderToReactEmail: ({ node, style }) => {
		const attributes = htmlAttributesSchema.parse(node.attrs ?? {});
		// biome-ignore lint/security/noDangerouslySetInnerHtml: the block's HTML is rendered as-is by design; `renderTemplate` sanitizes it first.
		return <div dangerouslySetInnerHTML={{ __html: attributes.html }} style={style} />;
	},
});

const containerBlockAttributesSchema = z.object({
	class: z.string().default(''),
	style: z.string().default(''),
});

/**
 * The Container block: a centered box with a maximum width that holds other
 * blocks. The width the inspector writes in its `style` is that maximum, so the
 * box still shrinks on narrow screens.
 */
export const ContainerBlockNode = EmailNode.create({
	addAttributes() {
		return {
			class: { default: '' },
			style: { default: `width:${DEFAULT_CONTAINER_BLOCK_WIDTH}` },
		};
	},
	content: 'block+',
	defining: true,
	group: 'block',
	name: CONTAINER_BLOCK_NODE_TYPE,
	parseHTML() {
		return [{ tag: 'div[data-container-block]' }];
	},
	renderHTML({ node }) {
		const { class: className, style } = containerBlockAttributesSchema.parse(node.attrs);
		// The block's own styles go last, so a margin set by the user wins over the centering.
		return ['div', { class: `node-${CONTAINER_BLOCK_NODE_TYPE} ${className}`.trim(), 'data-container-block': '', style: `margin-left:auto;margin-right:auto;max-width:100%;${style}` }, 0];
	},
	renderToReactEmail: ({ children, node, style }) => {
		const attributes = containerBlockAttributesSchema.parse(node.attrs ?? {});
		const { width, ...styles } = inlineStyleToObject(attributes.style);
		return (
			<Container className={attributes.class || undefined} style={{ ...style, maxWidth: width ?? DEFAULT_CONTAINER_BLOCK_WIDTH, ...styles }}>
				{children}
			</Container>
		);
	},
});

const spacerAttributesSchema = z.object({
	height: spacerHeightSchema.default(DEFAULT_SPACER_HEIGHT),
});

/**
 * A spacer: empty vertical space, as tall as its `height` attribute (pixels).
 * Rendered as a one-cell table with a fixed height and line height, which
 * email clients (Outlook included) keep.
 */
export const SpacerNode = EmailNode.create({
	addAttributes() {
		return {
			height: { default: DEFAULT_SPACER_HEIGHT },
		};
	},
	atom: true,
	draggable: true,
	group: 'block',
	name: SPACER_NODE_TYPE,
	parseHTML() {
		return [{ tag: 'div[data-spacer]' }];
	},
	renderHTML({ node }) {
		const height = spacerAttributesSchema.safeParse(node.attrs);
		const pixels = height.success ? height.data.height : DEFAULT_SPACER_HEIGHT;
		return ['div', { 'data-spacer': String(pixels), style: `height: ${pixels}px` }];
	},
	renderToReactEmail: ({ node, style }) => {
		const { height } = spacerAttributesSchema.parse(node.attrs ?? {});
		return (
			<table border={0} cellPadding={0} cellSpacing={0} role='presentation' style={style} width='100%'>
				<tbody>
					<tr>
						<td height={height} style={{ fontSize: '1px', height: `${height}px`, lineHeight: `${height}px` }}>
							&nbsp;
						</td>
					</tr>
				</tbody>
			</table>
		);
	},
});

/**
 * Creates the social block node: icons of social networks linking to the
 * user's profiles, aligned in one row. The icons are the PNG files the
 * instance serves ({@link socialIconPath}); links without a URL yet render
 * nothing. A block set to the brand's links (`brandLinks`) shows the given
 * brand links instead of its own.
 *
 * @param publicUrl - The public URL of the instance the icons are served from, without a trailing slash; empty for paths relative to the page (the editor).
 * @param brandLinks - The social links of the template's brand kit.
 */
export function createSocialNode(publicUrl: string, brandLinks: readonly SocialLink[] = []) {
	return EmailNode.create({
		addAttributes() {
			const defaults = socialAttributesSchema.parse({});
			return {
				alignment: { default: defaults.alignment },
				brandLinks: { default: defaults.brandLinks },
				links: { default: defaults.links },
				size: { default: defaults.size },
				style: { default: defaults.style },
			};
		},
		atom: true,
		draggable: true,
		group: 'block',
		name: SOCIAL_NODE_TYPE,
		parseHTML() {
			return [{ tag: 'div[data-social]' }];
		},
		renderHTML() {
			return ['div', { 'data-social': '' }];
		},
		renderToReactEmail: ({ node, style }) => {
			const attributes = socialAttributesSchema.parse(node.attrs ?? {});
			const links = (attributes.brandLinks ? brandLinks : attributes.links).filter(link => link.url !== '');
			if (links.length === 0) return null;
			const size = `${attributes.size}px`;
			const iconGap = socialIconGap(attributes.size);
			return (
				<table border={0} cellPadding={0} cellSpacing={0} role='presentation' style={style} width='100%'>
					<tbody>
						<tr>
							<td align={attributes.alignment}>
								{links.map((link, index) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: links may repeat a network, and the list is rendered once, never reordered.
									<Link href={link.url} key={index} style={{ display: 'inline-block', padding: `0 ${iconGap}px`, textDecoration: 'none' }}>
										<Img
											alt={SOCIAL_NETWORKS[link.network]}
											height={attributes.size}
											src={`${publicUrl}${socialIconPath(link.network, attributes.style)}`}
											style={{ border: 0, display: 'block', height: size, width: size }}
											width={attributes.size}
										/>
									</Link>
								))}
							</td>
						</tr>
					</tbody>
				</table>
			);
		},
	});
}

/** The social block node of the editor, whose icons load from the page's own origin. */
export const SocialNode = createSocialNode('');

/** Options of {@link createTemplateExtensions}. */
export interface TemplateExtensionOptions {
	/** The brand the template renders with: its social links fill the social blocks set to them. */
	readonly brand?: TemplateBrand;
	/** The public URL of the instance, without a trailing slash, for the social icons; empty for relative paths. */
	readonly publicUrl?: string;
}

/**
 * The email theme of every template. The editor shows it and the server render
 * applies it, so the rendered HTML looks like the editor.
 */
export const TEMPLATE_THEME = 'basic';

/**
 * Creates every extension allowed in a template document, with the email
 * theme ({@link TEMPLATE_THEME}).
 *
 * @param values - The values for the template variables, by key.
 * @param options - Where the social icons are served from and the brand's social links.
 */
export function createTemplateExtensions(values: TemplateValues = {}, options: TemplateExtensionOptions = {}): Extensions {
	return [
		StarterKit,
		ImageNode,
		ComponentNode,
		HtmlNode,
		ContainerBlockNode,
		SpacerNode,
		createSocialNode(options.publicUrl ?? '', options.brand?.socialLinks),
		createVariableNode(values),
		EmailTheming.configure({ theme: TEMPLATE_THEME }),
	];
}
