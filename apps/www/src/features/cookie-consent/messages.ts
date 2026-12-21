import type { Translator } from '@templr/i18n';

/** The copy of the c15t banner and dialog, from `landing.cookies` of `@templr/i18n`. */
export function consentMessages(t: Translator) {
	return {
		common: {
			acceptAll: t('landing.cookies.acceptAll'),
			rejectAll: t('landing.cookies.rejectAll'),
			customize: t('landing.cookies.customize'),
			save: t('landing.cookies.save'),
			close: t('landing.cookies.close'),
		},
		cookieBanner: {
			title: t('landing.cookies.title'),
			description: t('landing.cookies.description'),
		},
		consentManagerDialog: {
			title: t('landing.cookies.dialogTitle'),
			description: t('landing.cookies.dialogDescription'),
		},
		consentTypes: {
			necessary: { title: t('landing.cookies.necessaryTitle'), description: t('landing.cookies.necessaryDescription') },
			measurement: { title: t('landing.cookies.measurementTitle'), description: t('landing.cookies.measurementDescription') },
		},
		legalLinks: {
			privacyPolicy: t('landing.cookies.privacyPolicy'),
		},
	};
}
