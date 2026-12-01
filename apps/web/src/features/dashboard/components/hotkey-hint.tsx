'use client';

import { Kbd } from '@templr/ui/components/kbd';
import { cn } from '@templr/ui/lib/utils';
import { useFormattedHotkey } from './use-formatted-hotkey';

interface HotkeyHintProps {
	readonly className?: string;
	/** The combo, e.g. `mod+k`. */
	readonly combo: string;
}

/** A shortcut shown with `kbd`, written for the user's platform. Renders nothing until the platform is known. */
export function HotkeyHint({ className, combo }: HotkeyHintProps) {
	const text = useFormattedHotkey(combo);
	return text ? <Kbd className={cn(className)}>{text}</Kbd> : null;
}
