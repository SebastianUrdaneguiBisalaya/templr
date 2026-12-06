'use client';

import '@react-email/editor/themes/default.css';
import '@react-email/editor/styles/bubble-menu.css';
import '@react-email/editor/styles/slash-command.css';
import { imageSlashCommand, useEditorImage } from '@react-email/editor/plugins';
import { BULLET_LIST, BUTTON, CODE, DIVIDER, FOUR_COLUMNS, H1, H2, H3, NUMBERED_LIST, QUOTE, SECTION, type SlashCommandItem, TEXT, THREE_COLUMNS, TWO_COLUMNS } from '@react-email/editor/ui';
import { useTranslation } from '@templr/i18n/react';
import { createTemplateExtensions } from '@templr/render/extensions';
import { fillSection, SECTION_KEYS, type SectionInput, type SectionKey } from '@templr/render/sections';
import {
	COMPONENT_NODE_TYPE,
	CONTAINER_BLOCK_NODE_TYPE,
	DEFAULT_SPACER_HEIGHT,
	HTML_NODE_TYPE,
	parseEditorDocument,
	SECTION_PRESET_IMAGE_PATHS,
	SECTION_PRESET_TEXT_KEYS,
	SECTION_PRESETS,
	type SectionPresetCategory,
	type SectionPresetImages,
	type SectionPresetTexts,
	SOCIAL_NODE_TYPE,
	SPACER_NODE_TYPE,
	type TemplateDocument,
	type TemplateNode,
} from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { toast } from '@templr/ui/components/toast';
import type { Editor } from '@tiptap/core';
import { useHotkeys } from '@usehotkeys/react';
import {
	BarChart3Icon,
	BlocksIcon,
	CircleUserRoundIcon,
	CodeIcon,
	ImageIcon,
	ImagesIcon,
	LayoutGridIcon,
	LinkIcon,
	ListIcon,
	type LucideIcon,
	MegaphoneIcon,
	MessageSquareQuoteIcon,
	MousePointerClickIcon,
	MoveVerticalIcon,
	PanelBottomIcon,
	PanelTopIcon,
	QuoteIcon,
	ScaleIcon,
	Share2Icon,
	ShoppingBagIcon,
	ShoppingCartIcon,
	SquareDashedIcon,
	StarIcon,
	TagIcon,
} from 'lucide-react';
import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import { uploadAssetImage } from '@/features/assets/uploads';
import { HotkeyHint } from '@/features/dashboard/components/hotkey-hint';
import { useUnsavedChanges } from '@/features/dashboard/components/unsaved-changes';
import { AssetPickerDialog } from './asset-picker-dialog';
import { ColumnReorder } from './column-reorder';
import { ComponentBlock, ComponentWorkspaceContext } from './component-block';
import { ComponentPickerDialog } from './component-picker-dialog';
import { EditorSidebar } from './editor-sidebar';
import { EmailCanvas } from './email-canvas';
import { HtmlBlock } from './html-block';
import { HtmlEditorDialog } from './html-editor-dialog';
import { SocialBlock } from './social-block';
import { VariableChip } from './variable-chip';

/** The shortcut that saves right away. */
export const SAVE_HOTKEY = 'mod+s';

/** Whether the document in the editor is saved. */
export type SaveStatus = 'error' | 'saved' | 'saving' | 'unsaved';

/** The `@react-email/editor` blocks of the `/` menu and the side panel, with the key of their translated texts. */
const BLOCKS = [
	[TEXT, 'text'],
	[H1, 'title'],
	[H2, 'subtitle'],
	[H3, 'heading'],
	[BULLET_LIST, 'bulletList'],
	[NUMBERED_LIST, 'numberedList'],
	[QUOTE, 'quote'],
	[CODE, 'code'],
	[BUTTON, 'button'],
	[DIVIDER, 'divider'],
	[SECTION, 'section'],
	[TWO_COLUMNS, 'twoColumns'],
	[THREE_COLUMNS, 'threeColumns'],
	[FOUR_COLUMNS, 'fourColumns'],
	[imageSlashCommand, 'upload'],
] as const;

/** The icon of each section preset category. */
const PRESET_ICONS: Readonly<Record<SectionPresetCategory, LucideIcon>> = {
	avatar: CircleUserRoundIcon,
	ecommerce: ShoppingCartIcon,
	feedback: StarIcon,
	footer: PanelBottomIcon,
	gallery: LayoutGridIcon,
	header: PanelTopIcon,
	links: LinkIcon,
	list: ListIcon,
	marketing: MegaphoneIcon,
	pricing: TagIcon,
	stats: BarChart3Icon,
	testimonial: MessageSquareQuoteIcon,
};

/** The absolute URLs of the placeholder images of the presets, served by this instance; emails need absolute URLs. */
function presetImages(): SectionPresetImages {
	const { origin } = window.location;
	return { avatar: `${origin}${SECTION_PRESET_IMAGE_PATHS.avatar}`, logo: `${origin}${SECTION_PRESET_IMAGE_PATHS.logo}`, photo: `${origin}${SECTION_PRESET_IMAGE_PATHS.photo}` };
}

/** The icon of each brand section. */
const BRAND_SECTION_ICONS: Readonly<Record<SectionKey, LucideIcon>> = {
	callToAction: MousePointerClickIcon,
	hero: ImageIcon,
	legalFooter: ScaleIcon,
	productGrid: ShoppingBagIcon,
	testimonial: QuoteIcon,
};

/** The placeholder texts of the brand sections, under `templates.editor.brandSections.texts`. */
type BrandSectionText =
	| 'address'
	| 'author'
	| 'buyNow'
	| 'ctaButton'
	| 'ctaText'
	| 'ctaTitle'
	| 'heroButton'
	| 'heroText'
	| 'heroTitle'
	| 'notice'
	| 'photo'
	| 'privacy'
	| 'productName'
	| 'productName2'
	| 'productPrice'
	| 'productPrice2'
	| 'productsTitle'
	| 'quote'
	| 'role'
	| 'terms'
	| 'unsubscribe';

/**
 * The brand sections the editor inserts, filled with translated placeholder
 * texts and images; their links go to `#`, for the user to set, except the
 * legal footer's, which use the links of the brand kit.
 *
 * @param text - Translates a placeholder text of `templates.editor.brandSections.texts`.
 * @param images - The absolute URLs of the placeholder images.
 */
function brandSectionPlaceholders(text: (key: BrandSectionText) => string, images: SectionPresetImages): readonly SectionInput[] {
	const photo = { alt: text('photo'), src: images.photo };
	const product = (name: BrandSectionText, price: BrandSectionText) => ({ image: photo, link: { href: '#', label: text('buyNow') }, name: text(name), price: text(price) });
	return [
		{ content: { button: { href: '#', label: text('heroButton') }, image: photo, text: text('heroText'), title: text('heroTitle') }, key: 'hero' },
		{ content: { button: { href: '#', label: text('ctaButton') }, text: text('ctaText'), title: text('ctaTitle') }, key: 'callToAction' },
		{ content: { products: [product('productName', 'productPrice'), product('productName2', 'productPrice2')], title: text('productsTitle') }, key: 'productGrid' },
		{ content: { author: text('author'), avatar: { alt: text('author'), src: images.avatar }, quote: text('quote'), role: text('role') }, key: 'testimonial' },
		{
			content: { address: text('address'), notice: text('notice'), privacy: { label: text('privacy') }, terms: { label: text('terms') }, unsubscribe: { label: text('unsubscribe') } },
			key: 'legalFooter',
		},
	];
}

/** The key of the translated name of each `@react-email/editor` block category. */
const BLOCK_CATEGORIES: Readonly<Record<string, 'layout' | 'text'>> = { Layout: 'layout', Text: 'text' };

/** The server extensions the editor replaces with its own version (same name, attributes and output). */
const REPLACED_EXTENSIONS: ReadonlySet<string> = new Set(['image', 'variable', COMPONENT_NODE_TYPE, HTML_NODE_TYPE, SOCIAL_NODE_TYPE]);

/** Whether a node, or any node inside it, is an image still uploading (its `src` is a local `blob:` URL). */
function hasUploadingImage(node: TemplateNode): boolean {
	const src = node.attrs?.src;
	if (node.type === 'image' && typeof src === 'string' && src.startsWith('blob:')) return true;
	return (node.content ?? []).some(hasUploadingImage);
}

interface DocumentEditorOptions {
	/** Whether the role can change the document; otherwise it is read-only and never saved. */
	readonly editable: boolean;
	/** The toasts shown when the document cannot be saved. */
	readonly messages: { readonly invalid: string; readonly saveFailed: string };
	/** Saves the document, e.g. with a Server Action. */
	readonly saveDocument: (document: TemplateDocument) => Promise<{ readonly ok: boolean }>;
}

/** What {@link useDocumentEditor} returns. */
export interface DocumentEditorState {
	/** The editor, once the canvas created it. */
	readonly editorRef: RefObject<Editor | null>;
	/** Pass to the canvas: counts an edit and marks the document unsaved. */
	readonly onUpdate: () => void;
	/** The document in the editor, or `null` when it is not valid. */
	readonly readDocument: () => TemplateDocument | null;
	/** Saves the document; resolves to whether it is saved. */
	readonly save: () => Promise<boolean>;
	readonly status: SaveStatus;
}

/**
 * The save logic of a document edited with {@link DocumentCanvas} (templates
 * and components). Changes are saved only by `save`, the Save button or
 * `⌘S` / `Ctrl+S`; until then, leaving the page or reloading it asks first
 * (`useUnsavedChanges`). Images still uploading block the save.
 */
export function useDocumentEditor({ editable, messages, saveDocument }: DocumentEditorOptions): DocumentEditorState {
	const { t } = useTranslation();
	const [status, setStatus] = useState<SaveStatus>('saved');
	const editorRef = useRef<Editor | null>(null);
	/** Counts the edits, so a save only marks as saved the content it sent. */
	const edits = useRef(0);

	const readDocument = useCallback((): TemplateDocument | null => {
		const editor = editorRef.current;
		const parsed = editor ? parseEditorDocument(editor.getJSON()) : null;
		return parsed?.success ? parsed.data : null;
	}, []);

	const save = useCallback(async (): Promise<boolean> => {
		if (!editorRef.current) return false;
		const document = readDocument();
		if (document === null) {
			setStatus('error');
			toast.add({ title: messages.invalid, type: 'error' });
			return false;
		}
		if (document.content.some(hasUploadingImage)) {
			toast.add({ title: t('templates.editor.imagesUploading'), type: 'warning' });
			return false;
		}
		const sentEdits = edits.current;
		setStatus('saving');
		const saved = await saveDocument(document);
		if (!saved.ok) {
			setStatus('error');
			toast.add({ title: messages.saveFailed, type: 'error' });
			return false;
		}
		// Edits made while saving are still unsaved.
		setStatus(edits.current === sentEdits ? 'saved' : 'unsaved');
		return true;
	}, [messages.invalid, messages.saveFailed, readDocument, saveDocument, t]);

	const onUpdate = useCallback(() => {
		if (!editable) return;
		edits.current += 1;
		setStatus('unsaved');
	}, [editable]);

	useHotkeys(
		SAVE_HOTKEY,
		event => {
			event.preventDefault();
			if (editable) void save();
		},
		{ ignoreInputs: false, label: t('templates.editor.save') }
	);

	// A failed save keeps the changes unsaved.
	useUnsavedChanges(editable && status !== 'saved');

	return { editorRef, onUpdate, readDocument, save, status };
}

interface SaveControlsProps {
	readonly onSave: () => void;
	readonly status: SaveStatus;
}

/** The Save button, with its `⌘S` / `Ctrl+S` hint; disabled while there is nothing to save. */
export function SaveControls({ onSave, status }: SaveControlsProps) {
	const { t } = useTranslation();
	return (
		<Button disabled={status === 'saved' || status === 'saving'} onClick={onSave} size='sm' variant='outline'>
			{t('templates.editor.save')}
			<HotkeyHint combo={SAVE_HOTKEY} />
		</Button>
	);
}

interface DocumentCanvasProps {
	/** Whether reusable components can be inserted (templates); a component cannot contain components. */
	readonly components?: boolean;
	/** The saved document. */
	readonly document: TemplateDocument;
	readonly editable: boolean;
	/** From {@link useDocumentEditor}. */
	readonly editor: DocumentEditorState;
	readonly workspaceId: string;
}

/**
 * The visual editor of an email document with `@react-email/editor`, using
 * the same extensions the server validates and renders with: the canvas, the
 * `/` menu and the side panel (blocks, properties, variables). Images are
 * uploaded to the workspace images (with the upload toasts) from the `/`
 * menu, by pasting or dropping them, or picked from the workspace images.
 * With `components`, components of the workspace are inserted from the `/`
 * menu and shown read-only with their current content. HTML blocks are
 * inserted from the `/` menu, edited as code and previewed. Read-only when not
 * `editable`.
 */
export function DocumentCanvas({ components = false, document, editable, editor, workspaceId }: DocumentCanvasProps) {
	const { t } = useTranslation();
	const [galleryOpen, setGalleryOpen] = useState(false);
	const [componentPickerOpen, setComponentPickerOpen] = useState(false);
	const [htmlDialogOpen, setHtmlDialogOpen] = useState(false);
	// Where the block of a dialog goes. Opening a dialog moves the editor's selection, so it is kept when the dialog opens.
	const insertAt = useRef(0);
	// The browser image node uploads images; it has the same name, attributes and output as the template one.
	const imageExtension = useEditorImage({ uploadImage: file => uploadAssetImage(file, workspaceId) });
	// Column reordering, typing `{{ }}`, showing components and previewing HTML blocks and social icons only change how the document is edited, so the server does not need them.
	const extensions = useMemo(
		() => [...createTemplateExtensions().filter(extension => !REPLACED_EXTENSIONS.has(extension.name)), imageExtension, VariableChip, ComponentBlock, HtmlBlock, SocialBlock, ColumnReorder],
		[imageExtension]
	);
	const slashCommands = useMemo<SlashCommandItem[]>(() => {
		const category = (name: string) => {
			const key = BLOCK_CATEGORIES[name];
			return key === undefined ? name : t(`templates.editor.blockCategories.${key}`);
		};
		// Translated, and also found by their translated name in the `/` menu.
		const translated = BLOCKS.map(([block, key]): SlashCommandItem => {
			const title = t(`templates.editor.blocks.${key}.title`);
			return {
				...block,
				category: category(block.category),
				description: t(`templates.editor.blocks.${key}.description`),
				searchTerms: [...(block.searchTerms ?? []), title.toLowerCase()],
				title,
			};
		});
		const component: SlashCommandItem = {
			category: category('Layout'),
			command: ({ editor: tiptap, range }) => {
				tiptap.chain().focus().deleteRange(range).run();
				insertAt.current = tiptap.state.selection.from;
				setComponentPickerOpen(true);
			},
			description: t('templates.editor.blocks.component.description'),
			icon: <BlocksIcon size={20} />,
			searchTerms: ['component', 'reusable', 'header', 'footer', t('templates.editor.blocks.component.title').toLowerCase()],
			title: t('templates.editor.blocks.component.title'),
		};
		const html: SlashCommandItem = {
			category: category('Layout'),
			command: ({ editor: tiptap, range }) => {
				tiptap.chain().focus().deleteRange(range).run();
				insertAt.current = tiptap.state.selection.from;
				setHtmlDialogOpen(true);
			},
			description: t('templates.editor.blocks.html.description'),
			icon: <CodeIcon size={20} />,
			searchTerms: ['html', 'code', 'css', 'custom', 'embed', t('templates.editor.blocks.html.title').toLowerCase()],
			title: t('templates.editor.blocks.html.title'),
		};
		const container: SlashCommandItem = {
			category: category('Layout'),
			command: ({ editor: tiptap, range }) => {
				tiptap
					.chain()
					.focus()
					.deleteRange(range)
					.insertContent({ content: [{ type: 'paragraph' }], type: CONTAINER_BLOCK_NODE_TYPE })
					.run();
			},
			description: t('templates.editor.blocks.container.description'),
			icon: <SquareDashedIcon size={20} />,
			searchTerms: ['container', 'box', 'wrapper', 'width', t('templates.editor.blocks.container.title').toLowerCase()],
			title: t('templates.editor.blocks.container.title'),
		};
		const spacer: SlashCommandItem = {
			category: category('Layout'),
			command: ({ editor: tiptap, range }) => {
				tiptap
					.chain()
					.focus()
					.deleteRange(range)
					.insertContent({ attrs: { height: DEFAULT_SPACER_HEIGHT }, type: SPACER_NODE_TYPE })
					.run();
			},
			description: t('templates.editor.blocks.spacer.description'),
			icon: <MoveVerticalIcon size={20} />,
			searchTerms: ['spacer', 'space', 'gap', 'margin', t('templates.editor.blocks.spacer.title').toLowerCase()],
			title: t('templates.editor.blocks.spacer.title'),
		};
		const social: SlashCommandItem = {
			category: category('Layout'),
			command: ({ editor: tiptap, range }) => {
				tiptap.chain().focus().deleteRange(range).insertContent({ type: SOCIAL_NODE_TYPE }).run();
			},
			description: t('templates.editor.blocks.social.description'),
			icon: <Share2Icon size={20} />,
			searchTerms: ['social', 'networks', 'icons', 'follow', t('templates.editor.blocks.social.title').toLowerCase()],
			title: t('templates.editor.blocks.social.title'),
		};
		const texts = Object.fromEntries(SECTION_PRESET_TEXT_KEYS.map(key => [key, t(`templates.editor.sections.texts.${key}`)])) as SectionPresetTexts; // Built from the full key list, so every key is present.
		const presets = SECTION_PRESETS.map((preset): SlashCommandItem => {
			const Icon = PRESET_ICONS[preset.category];
			const title = t(`templates.editor.sections.presets.${preset.id}.title`);
			return {
				category: t('templates.editor.blockCategories.sections'),
				command: ({ editor: tiptap, range }) => {
					tiptap
						.chain()
						.focus()
						.deleteRange(range)
						.insertContent([...preset.build(texts, presetImages())])
						.run();
				},
				description: t(`templates.editor.sections.presets.${preset.id}.description`),
				icon: <Icon size={20} />,
				searchTerms: ['section', preset.category, t(`templates.editor.sections.categories.${preset.category}`), title.toLowerCase()],
				title,
			};
		});
		const brandSections = SECTION_KEYS.map((key): SlashCommandItem => {
			const Icon = BRAND_SECTION_ICONS[key];
			const title = t(`templates.editor.brandSections.${key}.title`);
			return {
				category: t('templates.editor.blockCategories.brandSections'),
				command: ({ editor: tiptap, range }) => {
					// Filled when inserted, as the placeholder images need the page's origin.
					const input = brandSectionPlaceholders(name => t(`templates.editor.brandSections.texts.${name}`), presetImages()).find(section => section.key === key);
					const blocks = input === undefined ? null : fillSection(input);
					if (!blocks?.ok) return;
					tiptap
						.chain()
						.focus()
						.deleteRange(range)
						.insertContent([...blocks.data])
						.run();
				},
				description: t(`templates.editor.brandSections.${key}.description`),
				icon: <Icon size={20} />,
				searchTerms: ['section', 'brand', key.toLowerCase(), t('templates.editor.blockCategories.brandSections').toLowerCase(), title.toLowerCase()],
				title,
			};
		});
		return [
			...translated,
			container,
			spacer,
			social,
			...(components ? [component] : []),
			html,
			{
				category: category(imageSlashCommand.category),
				command: ({ editor: tiptap, range }) => {
					tiptap.chain().focus().deleteRange(range).run();
					insertAt.current = tiptap.state.selection.from;
					setGalleryOpen(true);
				},
				description: t('templates.editor.blocks.gallery.description'),
				icon: <ImagesIcon size={20} />,
				searchTerms: ['image', 'gallery', 'asset', 'picture', 'photo', t('templates.editor.blocks.gallery.title').toLowerCase()],
				title: t('templates.editor.blocks.gallery.title'),
			},
			...brandSections,
			...presets,
		];
	}, [components, t]);

	function insertFromDialog(content: TemplateNode) {
		editor.editorRef.current?.chain().focus().insertContentAt(insertAt.current, content).run();
	}

	return (
		<ComponentWorkspaceContext value={workspaceId}>
			<EmailCanvas
				content={document}
				editable={editable}
				extensions={extensions}
				onEditor={instance => {
					editor.editorRef.current = instance;
				}}
				onUpdate={editor.onUpdate}
				sidebar={<EditorSidebar blocks={slashCommands} editable={editable} />}
				slashCommands={slashCommands}
			/>
			<AssetPickerDialog onOpenChange={setGalleryOpen} onPick={src => insertFromDialog({ attrs: { src }, type: 'image' })} open={galleryOpen} workspaceId={workspaceId} />
			<HtmlEditorDialog html='' onOpenChange={setHtmlDialogOpen} onSave={html => insertFromDialog({ attrs: { html }, type: HTML_NODE_TYPE })} open={htmlDialogOpen} />
			{components && (
				<ComponentPickerDialog
					onOpenChange={setComponentPickerOpen}
					onPick={componentId => insertFromDialog({ attrs: { componentId }, type: COMPONENT_NODE_TYPE })}
					open={componentPickerOpen}
					workspaceId={workspaceId}
				/>
			)}
		</ComponentWorkspaceContext>
	);
}
