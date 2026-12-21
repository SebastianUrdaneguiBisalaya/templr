import '@c15t/translations/es';
import { googleTagManager } from '@c15t/integrations/google-tag-manager';
import { defineConsentConfig, local } from 'c15t/next';

/** The id of the Google Tag Manager container (`GTM-XXXXXXX`). Without it nothing is loaded. */
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

/**
 * The cookie consent of the landing page. The choice stays in the visitor's
 * browser (`local()`): the landing page has no backend, so nothing is sent
 * anywhere. Google Tag Manager is requested only once the visitor allows
 * `measurement` (analytics); every visitor gets the strict opt-in policy,
 * since there is no geolocation. This file is bundled into the browser: no secrets.
 */
export default defineConsentConfig({
	mode: local({ acknowledgeNoRecords: true }),
	scripts: GTM_ID ? [googleTagManager({ id: GTM_ID, loadMode: 'after-consent', category: 'measurement' })] : [],
});
