'use client';

import { EDITOR_THEMES, getEmailTheming, setGlobalStyles } from '@react-email/editor/plugins';
import { BRAND_KIT_VARIABLES } from '@templr/brand-kits/tokens';
import { useTranslation } from '@templr/i18n/react';
import { Badge } from '@templr/ui/components/badge';
import { Field, FieldDescription, FieldLabel } from '@templr/ui/components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { useId } from 'react';
import { EMAIL_TOKEN_TARGETS, readPanelToken, writePanelToken } from '../brand-styles';
import { useTemplateBrand } from './brand-context';
import { BrandTokenSelect } from './brand-token-select';

/** The value of the choice that follows the workspace's default brand kit. */
const WORKSPACE_DEFAULT = 'default';

/** The brand kit of the template: the workspace default or one of its brand kits. Read-only without `onBrandKitChange`. */
function BrandKitSelect() {
	const { t } = useTranslation();
	const id = useId();
	const { brandKitId, brandKits, onBrandKitChange } = useTemplateBrand();
	const fallback = brandKits.find(kit => kit.isDefault);
	const items = [
		{ label: fallback ? t('templates.editor.brand.workspaceDefaultNamed', { name: fallback.name }) : t('templates.editor.brand.workspaceDefault'), value: WORKSPACE_DEFAULT },
		...brandKits.map(kit => ({ label: kit.name, value: kit.id })),
	];
	const linked = brandKits.some(kit => kit.id === brandKitId);

	return (
		<Field>
			<FieldLabel className='text-xs' htmlFor={id}>
				{t('templates.editor.brand.kit')}
			</FieldLabel>
			<Select
				disabled={onBrandKitChange === undefined || brandKits.length === 0}
				items={items}
				onValueChange={next => {
					if (typeof next === 'string') onBrandKitChange?.(next === WORKSPACE_DEFAULT ? null : next);
				}}
				value={brandKits.length === 0 ? null : linked && brandKitId !== null ? brandKitId : WORKSPACE_DEFAULT}
			>
				<SelectTrigger className='h-8 w-full text-xs' id={id} size='sm'>
					<SelectValue placeholder={t('templates.editor.brand.noKitsOption')} />
				</SelectTrigger>
				<SelectContent>
					{items.map(item => (
						<SelectItem key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{brandKits.length === 0 && <FieldDescription className='text-xs'>{t('templates.editor.brand.noKits')}</FieldDescription>}
		</Field>
	);
}

/**
 * The brand kit section of the email's Properties: the brand kit the template
 * follows, the email styles (background, text, links, buttons, width) that
 * take its tokens, and the variables of its legal links.
 */
export function BrandProperties() {
	const { t } = useTranslation();
	const { editor } = useCurrentEditor();
	const theming = useEditorState({ editor, selector: ({ editor: current }) => (current ? getEmailTheming(current) : null) });

	return (
		<section className='flex flex-col gap-2 border-t pt-4'>
			<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.brand.title')}</h3>
			<FieldDescription className='text-xs'>{t('templates.editor.brand.description')}</FieldDescription>
			<BrandKitSelect />
			{editor && theming && (
				<>
					<h4 className='pt-2 text-xs font-medium text-muted-foreground'>{t('templates.editor.brand.emailTitle')}</h4>
					{EMAIL_TOKEN_TARGETS.map(target => (
						<BrandTokenSelect
							key={target.id}
							kind={target.kind}
							label={t(`templates.editor.brand.email.${target.id}`)}
							onChange={token => setGlobalStyles(editor, writePanelToken(theming.styles, EDITOR_THEMES[theming.theme], target, token))}
							value={readPanelToken(theming.styles, target)}
						/>
					))}
				</>
			)}
			<FieldDescription className='pt-2 text-xs'>{t('templates.editor.brand.legalVariables')}</FieldDescription>
			<ul className='flex flex-wrap gap-1.5'>
				{BRAND_KIT_VARIABLES.map(key => (
					<li key={key}>
						<Badge className='font-mono font-normal select-all' variant='secondary'>{`{{${key}}}`}</Badge>
					</li>
				))}
			</ul>
		</section>
	);
}
