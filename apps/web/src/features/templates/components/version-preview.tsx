'use client';

import type { PreviewValues } from '@templr/api';
import type { TemplateVariable } from '@templr/templates/schemas';
import { useCallback } from 'react';
import { previewVersionAction } from '@/lib/templates/actions';
import { TemplatePreview } from './template-preview';

interface VersionPreviewProps {
	/** The download name, without the `.html` extension. */
	readonly fileName: string;
	readonly templateId: string;
	/** The variables of the version's document. */
	readonly variables: readonly TemplateVariable[];
	readonly version: number;
	readonly workspaceId: string;
}

/** The preview and HTML download of one published version of a template. */
export function VersionPreview({ fileName, templateId, variables, version, workspaceId }: VersionPreviewProps) {
	const loadVariables = useCallback(() => Promise.resolve(variables), [variables]);
	const render = useCallback((values: PreviewValues) => previewVersionAction(workspaceId, templateId, version, values), [templateId, version, workspaceId]);
	return <TemplatePreview fileName={fileName} loadVariables={loadVariables} render={render} />;
}
