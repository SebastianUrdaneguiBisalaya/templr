/**
 * `@templr/i18n`: the interface translations (English and Spanish) and the
 * locale detection. React bindings live in `@templr/i18n/react`.
 *
 * @example
 * ```ts
 * import { getTranslator, resolveLocale } from '@templr/i18n';
 *
 * const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language') });
 * const t = getTranslator(locale);
 * t('auth.signIn.title'); // 'Sign in'
 * ```
 *
 * @packageDocumentation
 */

export { type LocaleSources, matchLocale, resolveLocale } from './detect';
export { createI18n, getTranslator, type Translator } from './instance';
export { getLegalDocument, type LegalBlock, type LegalDocument, type LegalDocumentKind, type LegalHighlight, type LegalSection } from './legal';
export { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS, LOCALES, type Locale, localeSchema, serializeLocaleCookie } from './locales';
export type { Translation } from './resources/en';
