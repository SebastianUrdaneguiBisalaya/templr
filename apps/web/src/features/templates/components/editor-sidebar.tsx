'use client';

import '@react-email/editor/styles/inspector.css';
import './editor-sidebar.css';
import { EditorFocusScope, Inspector, type SlashCommandItem } from '@react-email/editor/ui';
import { useTranslation } from '@templr/i18n/react';
import { COMPONENT_NODE_TYPE, CONTAINER_BLOCK_NODE_TYPE, DEFAULT_SPACER_HEIGHT, HTML_NODE_TYPE, SOCIAL_NODE_TYPE, SPACER_NODE_TYPE, socialAttributesSchema } from '@templr/templates/schemas';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import { useCurrentEditor } from '@tiptap/react';
import { BlockBrandProperties } from './block-brand-properties';
import { BlockStyleProperties } from './block-style-properties';
import { BrandProperties } from './brand-properties';
import { DarkColorsProperties } from './dark-colors-properties';
import { DividerProperties } from './divider-properties';
import { ImageAlignmentProperties } from './image-alignment-properties';
import { SocialProperties } from './social-properties';
import { SpacerProperties } from './spacer-properties';
import { VariablesPanel } from './variables-panel';

interface EditorSidebarProps {
	/** The blocks to insert: the same as the `/` menu. */
	readonly blocks: readonly SlashCommandItem[];
	/** Whether the template can be edited; otherwise only the variables are shown, read-only. */
	readonly editable: boolean;
}

/**
 * The editor's right panel. "Blocks" inserts a block at the cursor (the same
 * blocks as the `/` menu); "Properties" edits the selected block with the
 * `@react-email/editor` inspector (a spacer, its height; a social block, its
 * networks and icons), or the email's
 * styles, brand kit and dark mode colors when nothing is selected (with the
 * brand tokens of the selected block); "Variables" lists the variables of the
 * email ({@link VariablesPanel}). Roles that cannot edit see only the
 * variables. The panel is a focus scope of the editor, so using it keeps the
 * selection.
 */
export function EditorSidebar({ blocks, editable }: EditorSidebarProps) {
	const { t } = useTranslation();
	const { editor } = useCurrentEditor();
	const categories = [...new Set(blocks.map(block => block.category))];

	function insert(block: SlashCommandItem) {
		if (!editor) return;
		// An empty range at the end of the selection: the block goes after what is selected.
		const at = editor.state.selection.to;
		block.command({ editor, range: { from: at, to: at } });
	}

	return (
		<EditorFocusScope>
			<aside
				aria-label={t('templates.editor.sidebar.label')}
				className='editor-sidebar flex w-80 shrink-0 flex-col border-l bg-background [--re-bg-hover:var(--muted)] [--re-bg:var(--background)] [--re-border:var(--border)] [--re-text-muted:var(--muted-foreground)] [--re-text:var(--foreground)]'
			>
				<Tabs className='flex min-h-0 flex-1 flex-col gap-0' defaultValue={editable ? 'blocks' : 'variables'}>
					<div className='border-b p-2'>
						<TabsList className='w-full'>
							{editable && (
								<>
									<TabsTrigger value='blocks'>{t('templates.editor.sidebar.blocks')}</TabsTrigger>
									<TabsTrigger value='properties'>{t('templates.editor.sidebar.properties')}</TabsTrigger>
								</>
							)}
							<TabsTrigger value='variables'>{t('templates.editor.sidebar.variables')}</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent className='min-h-0 flex-1 overflow-y-auto p-3' value='blocks'>
						<div className='flex flex-col gap-4'>
							{categories.map(category => (
								<section className='flex flex-col gap-2' key={category}>
									<h2 className='text-xs font-medium text-muted-foreground'>{category}</h2>
									<div className='grid grid-cols-2 gap-2'>
										{blocks
											.filter(block => block.category === category)
											.map(block => (
												<button
													className='flex flex-col items-center gap-1.5 rounded-md border bg-background px-2 py-3 text-center text-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-5 [&_svg]:text-muted-foreground'
													key={block.title}
													onClick={() => insert(block)}
													title={block.description}
													type='button'
												>
													{block.icon}
													<span className='line-clamp-2'>{block.title}</span>
												</button>
											))}
									</div>
								</section>
							))}
						</div>
					</TabsContent>
					<TabsContent className='min-h-0 flex-1 overflow-y-auto p-3 text-xs' value='properties'>
						<Inspector.Root className='flex flex-col gap-4'>
							<Inspector.Breadcrumb />
							<Inspector.Document>
								{() => (
									<>
										<Inspector.Document />
										<BrandProperties />
										<DarkColorsProperties />
									</>
								)}
							</Inspector.Document>
							<Inspector.Node>
								{context => {
									if (context.nodeType === SOCIAL_NODE_TYPE) {
										const attributes = socialAttributesSchema.safeParse({
											alignment: context.getAttr('alignment'),
											brandLinks: context.getAttr('brandLinks'),
											links: context.getAttr('links'),
											size: context.getAttr('size'),
											style: context.getAttr('style'),
										});
										return (
											<SocialProperties
												attributes={attributes.success ? attributes.data : socialAttributesSchema.parse({})}
												onChange={(name, value) => context.setAttr(name, value)}
											/>
										);
									}
									if (context.nodeType === COMPONENT_NODE_TYPE || context.nodeType === HTML_NODE_TYPE) return <Inspector.Node />;
									if (context.nodeType === CONTAINER_BLOCK_NODE_TYPE) {
										const style = context.getAttr('style');
										return (
											<>
												<Inspector.Size {...context} />
												<Inspector.Padding {...context} />
												<Inspector.Background {...context} />
												<Inspector.Border {...context} />
												<BlockStyleProperties
													nodeType={context.nodeType}
													onStyleChange={next => context.setAttr('style', next)}
													style={typeof style === 'string' ? style : ''}
												/>
												<BlockBrandProperties onStyleChange={next => context.setAttr('style', next)} style={typeof style === 'string' ? style : ''} />
											</>
										);
									}
									if (context.nodeType === 'horizontalRule') {
										return <DividerProperties position={context.nodePos.pos} />;
									}
									if (context.nodeType !== SPACER_NODE_TYPE) {
										const style = context.getAttr('style');
										const alignment = context.getAttr('alignment');
										return (
											<>
												{context.nodeType === 'image' && (
													<ImageAlignmentProperties alignment={typeof alignment === 'string' ? alignment : 'center'} onChange={next => context.setAttr('alignment', next)} />
												)}
												<Inspector.Node />
												{context.nodeType !== 'image' && (
													<BlockStyleProperties
														nodeType={context.nodeType}
														onStyleChange={next => context.setAttr('style', next)}
														style={typeof style === 'string' ? style : ''}
													/>
												)}
												<BlockBrandProperties onStyleChange={next => context.setAttr('style', next)} style={typeof style === 'string' ? style : ''} />
											</>
										);
									}
									const height = context.getAttr('height');
									const value = typeof height === 'number' ? height : DEFAULT_SPACER_HEIGHT;
									return <SpacerProperties height={value} key={value} onHeightChange={next => context.setAttr('height', next)} />;
								}}
							</Inspector.Node>
							<Inspector.Text />
						</Inspector.Root>
					</TabsContent>
					<TabsContent className='min-h-0 flex-1 overflow-y-auto p-3 text-sm' value='variables'>
						<VariablesPanel editable={editable} />
					</TabsContent>
				</Tabs>
			</aside>
		</EditorFocusScope>
	);
}
