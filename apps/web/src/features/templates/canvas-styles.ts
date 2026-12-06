import type { PanelGroup } from '@react-email/editor/plugins';

/** The email styles the editor's canvas draws around the document. */
export interface CanvasStyles {
	/** The body background, as CSS; `undefined` keeps the white of the card. */
	readonly background: string | undefined;
	/** The width of the email's content, as CSS. */
	readonly contentWidth: string;
}

/** The content width of an email without one: the React Email container's. */
const DEFAULT_CONTENT_WIDTH = '600px';

/** An email style as CSS: a number is in pixels; text (a color, a token reference) is kept. */
function readValue(panels: readonly PanelGroup[], group: 'body' | 'container', prop: 'backgroundColor' | 'width'): string | undefined {
	const value = panels.find(panel => panel.id === group)?.inputs.find(input => input.prop === prop && (input.classReference ?? group) === group)?.value;
	if (typeof value === 'number') return `${value}px`;
	if (typeof value !== 'string' || value === '') return undefined;
	return /^\d+(\.\d+)?$/.test(value) ? `${value}px` : value;
}

/**
 * Reads the styles of the canvas from the email styles.
 *
 * @param panels - The email styles (`getEmailTheming(editor).styles`).
 */
export function readCanvasStyles(panels: readonly PanelGroup[]): CanvasStyles {
	const width = readValue(panels, 'container', 'width');
	return {
		background: readValue(panels, 'body', 'backgroundColor'),
		// A percentage is relative to the viewport of the email client; the canvas keeps the default.
		contentWidth: width === undefined || width.endsWith('%') ? DEFAULT_CONTENT_WIDTH : width,
	};
}
