'use client';

import { htmlForColorMode } from '@templr/templates/schemas';
import { useRef, useState } from 'react';

interface HtmlFrameProps {
	readonly html: string;
	/** The accessible name of the frame. */
	readonly title: string;
}

/**
 * HTML shown in a sandboxed frame as tall as its content: it cannot be
 * clicked, run scripts or submit forms. Used for components and HTML blocks
 * in the canvas.
 */
export function HtmlFrame({ html, title }: HtmlFrameProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [height, setHeight] = useState(0);

	function measure() {
		const body = frame.current?.contentDocument?.body;
		if (body) setHeight(body.scrollHeight);
	}

	return (
		<iframe
			className='pointer-events-none block w-full border-0 bg-transparent'
			onLoad={measure}
			ref={frame}
			// Same origin only to measure its height; scripts stay blocked.
			sandbox='allow-same-origin'
			// The canvas is always light, so the viewer's dark system must not apply the email's dark styles.
			srcDoc={htmlForColorMode(html, 'light')}
			style={{ height }}
			tabIndex={-1}
			title={title}
		/>
	);
}
