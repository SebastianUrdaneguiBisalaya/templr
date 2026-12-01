'use client';

import '@react-email/editor/themes/default.css';
import { EmailEditor } from '@react-email/editor';
import { EmailTheming } from '@react-email/editor/plugins';
import { createTemplateExtensions } from '@templr/templates/extensions';
import type { TemplateDocument } from '@templr/templates/schemas';
import { useMemo } from 'react';

interface TemplateDocumentViewerProps {
	readonly document: TemplateDocument;
}

/** A template document shown read-only, with the editor's look, e.g. a published version. */
export function TemplateDocumentViewer({ document }: TemplateDocumentViewerProps) {
	const extensions = useMemo(() => [...createTemplateExtensions(), EmailTheming.configure({ theme: 'basic' })], []);
	return <EmailEditor content={document} editable={false} extensions={extensions} />;
}
