/**
 * The languages of the docs, the same as the rest of Templr: one folder per
 * locale in `content/docs` (`en/`, `es/`), always in the URL (`/en/docs`,
 * `/es/docs`), and the Fumadocs UI texts in both languages.
 *
 * @module
 */

import { DEFAULT_LOCALE, LOCALES } from '@templr/i18n';
import { defineI18n } from 'fumadocs-core/i18n';
import { uiTranslations } from 'fumadocs-ui/i18n';

/** The Fumadocs i18n config: the project locales, read from `content/docs/<locale>/`. */
export const docsI18n = defineI18n({
	defaultLanguage: DEFAULT_LOCALE,
	hideLocale: 'never',
	languages: [...LOCALES],
	parser: 'dir',
});

/** The texts of the Fumadocs UI (search, table of contents, theme switch...) in each locale. */
export const docsTranslations = docsI18n
	.translations()
	.extend(uiTranslations())
	.add({
		en: { displayName: 'English' },
		es: {
			'Choose a language(language switcher)': 'Elige un idioma',
			'Close Search(search dialog)(aria-label)': 'Cerrar búsqueda',
			'Close Sidebar(aria-label)': 'Cerrar barra lateral',
			'Close Sidebar(sidebar)(aria-label)': 'Cerrar barra lateral',
			'Collapse Sidebar(sidebar)(aria-label)': 'Contraer barra lateral',
			'Copied Anchor Link(heading anchor)(aria-label)': 'Enlace copiado',
			'Copied Text(code block)(aria-label)': 'Texto copiado',
			'Copy Anchor Link(heading anchor)(aria-label)': 'Copiar enlace',
			'Copy Text(code block)(aria-label)': 'Copiar texto',
			'Dark(theme switcher)(aria-label)': 'Oscuro',
			'Default(type table)': 'Por defecto',
			'Hide Sidebar(sidebar)': 'Ocultar barra lateral',
			'Language(language switcher)': 'Idioma',
			'Last updated on(page footer)': 'Última actualización',
			'Light(theme switcher)(aria-label)': 'Claro',
			'Next Page(pagination)': 'Página siguiente',
			'No Headings(table of contents)': 'Sin encabezados',
			'No results found(search dialog)': 'No se encontraron resultados',
			'On this page(table of contents)': 'En esta página',
			'Open Search(search trigger)(aria-label)': 'Abrir búsqueda',
			'Open Sidebar(aria-label)': 'Abrir barra lateral',
			'Open Sidebar(sidebar)(aria-label)': 'Abrir barra lateral',
			'Page Not Found(404 not found page)': 'Página no encontrada',
			'Parameters(type table)': 'Parámetros',
			'Previous Page(pagination)': 'Página anterior',
			'Prop(type table)': 'Propiedad',
			'Returns(type table)': 'Devuelve',
			'Search failed(search dialog)': 'La búsqueda falló',
			'Search(search dialog)': 'Buscar',
			'Search(search trigger)': 'Buscar',
			'Show Sidebar(sidebar)': 'Mostrar barra lateral',
			'Skip to Content(skip link)': 'Ir al contenido',
			'System(theme switcher)(aria-label)': 'Sistema',
			'Table of Contents(inline table of contents)': 'Índice',
			'The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.(404 not found page)':
				'Es posible que la página que buscas se haya eliminado, haya cambiado de nombre o no esté disponible por ahora.',
			'Theme(site menu)': 'Tema',
			'Toggle Menu(home layout header)(aria-label)': 'Abrir o cerrar menú',
			'Toggle Theme(theme switcher)(aria-label)': 'Cambiar tema',
			'Type(type table)': 'Tipo',
			displayName: 'Español',
		},
	});
