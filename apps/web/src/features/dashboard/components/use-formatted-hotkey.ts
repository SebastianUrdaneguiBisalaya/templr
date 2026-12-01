'use client';

import { formatHotkey } from '@usehotkeys/core';
import { useSyncExternalStore } from 'react';

/** The platform never changes while the page is open, so there is nothing to listen to. */
const subscribe = () => () => {
	// Nothing to unsubscribe.
};

/**
 * A combo written for the user's platform (`mod+k` → `⌘K` on macOS, `Ctrl+K`
 * elsewhere). `null` on the server and while hydrating, because the platform
 * is only known in the browser; this avoids a hydration mismatch.
 *
 * @param combo - The combo, e.g. `mod+k`.
 */
export function useFormattedHotkey(combo: string): string | null {
	return useSyncExternalStore(
		subscribe,
		() => formatHotkey(combo),
		() => null
	);
}
