/**
 * Runs once when the server starts (Next.js instrumentation).
 *
 * @module
 */

/** Uploads the social icons to the bucket in the background; the server does not wait for it. */
export async function register(): Promise<void> {
	if (process.env.NEXT_RUNTIME !== 'nodejs') return;
	const { uploadSocialIcons } = await import('./lib/social-icons/upload');
	void uploadSocialIcons();
}
