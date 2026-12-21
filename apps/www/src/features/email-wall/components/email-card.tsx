'use client';

import { useEffect, useRef } from 'react';

/** The height of the email, in pixels, assumed until it is measured. */
const PLACEHOLDER_HEIGHT = 840;

interface EmailCardProps {
	/** Load the email right away instead of when it nears the screen. */
	readonly eager?: boolean;
	/** The natural height of the email, in pixels, once it is measured. */
	readonly height?: number;
	/** Called once with the natural height of the email, in pixels. */
	readonly onMeasure?: (src: string, height: number) => void;
	/** The URL of the email's HTML; without it the card is an empty slot. */
	readonly src?: string;
}

/** The natural height of the email inside the frame, or `undefined` while it is not loaded. */
function measure(frame: HTMLIFrameElement): number | undefined {
	const doc = frame.contentDocument;
	if (!doc || doc.URL === 'about:blank' || doc.readyState !== 'complete') return undefined;
	const height = Math.ceil(doc.body?.scrollHeight ?? 0);
	return height > 0 ? height : undefined;
}

/**
 * A card of the wall, 300px wide: the email at its real width (600px) scaled to
 * half, as tall as the email itself. The frame is sandboxed without scripts, so
 * the email runs no code and its styles stay inside; `allow-same-origin` only
 * lets the card read the height of the (static, own) HTML.
 */
export function EmailCard({ eager = false, height, onMeasure, src }: EmailCardProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const natural = height ?? PLACEHOLDER_HEIGHT;

	// The frame may have finished loading before React attached `onLoad`.
	useEffect(() => {
		const element = frame.current;
		if (!element || !src || !onMeasure || height !== undefined) return;
		const measured = measure(element);
		if (measured !== undefined) onMeasure(src, measured);
	}, [height, onMeasure, src]);

	if (!src) return <div className='rounded-[10px] border border-dashed border-white/15 bg-white/5' style={{ height: natural / 2 }} />;

	return (
		<div className='overflow-hidden rounded-[10px] bg-white' style={{ height: natural / 2 }}>
			<iframe
				className='w-[600px] origin-top-left scale-50 border-0'
				loading={eager ? 'eager' : 'lazy'}
				onLoad={event => {
					if (!onMeasure || height !== undefined) return;
					const measured = measure(event.currentTarget);
					if (measured !== undefined) onMeasure(src, measured);
				}}
				ref={frame}
				sandbox='allow-same-origin'
				scrolling='no'
				src={src}
				style={{ height: natural }}
				tabIndex={-1}
				title={src}
			/>
		</div>
	);
}
