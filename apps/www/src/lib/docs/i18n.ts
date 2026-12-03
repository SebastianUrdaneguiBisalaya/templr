/**
 * The languages of the docs, the same as the rest of Templr: one folder per
 * locale in `content/docs` (`en/`, `es/`), always in the URL (`/en/docs`,
 * `/es/docs`), and the Fumadocs UI texts in both languages.
 *
 * @module
 */

import { DEFAULT_LOCALE, LOCALES } from '@templr/i18n';
import { defineI18n } from 'fumadocs-core/i18n';
import { openapiTranslations } from 'fumadocs-openapi/i18n';
import { uiTranslations } from 'fumadocs-ui/i18n';

/** The Fumadocs i18n config: the project locales, read from `content/docs/<locale>/`. */
export const docsI18n = defineI18n({
	defaultLanguage: DEFAULT_LOCALE,
	hideLocale: 'never',
	languages: [...LOCALES],
	parser: 'dir',
});

/** The texts of the Fumadocs UI (search, table of contents, theme switch, API reference...) in each locale. */
export const docsTranslations = docsI18n
	.translations()
	.extend(uiTranslations())
	.extend(openapiTranslations())
	.add({
		en: { displayName: 'English' },
		es: {
			'Authorization(operation page)': 'Autorización',
			'Authorization(security scheme)': 'Autorización',
			'Bearer <token>(security scheme)': 'Bearer <token>',
			'Callbacks(operation page)': 'Callbacks',
			'Close(operation page)': 'Cerrar',
			'Code language(operation page)': 'Lenguaje del código',
			'Cookie Parameters(operation page)': 'Parámetros de cookie',
			'Default(operation page)': 'Por defecto',
			'Default(schema UI)': 'Por defecto',
			'Deprecated(operation page)': 'Obsoleto',
			'Deprecated(schema UI)': 'Obsoleto',
			'Deprecated(security scheme)': 'Obsoleto',
			'Empty(operation page)': 'Vacío',
			'Example Request(operation page)': 'Ejemplo de petición',
			'Example Requests(operation page)': 'Ejemplos de petición',
			'Example Response(operation page)': 'Ejemplo de respuesta',
			'Example request(operation page)': 'Ejemplo de petición',
			'Example {key}(operation page)': 'Ejemplo {key}',
			'Example(operation page)': 'Ejemplo',
			'Example(schema UI)': 'Ejemplo',
			'Filter Properties(schema UI)': 'Filtrar propiedades',
			'Format(schema UI)': 'Formato',
			'Header Parameters(operation page)': 'Parámetros de cabecera',
			'Items(schema UI)': 'Elementos',
			'Length(schema UI)': 'Longitud',
			'Match(schema UI)': 'Patrón',
			'Media type(operation page)': 'Tipo de contenido',
			'Multiple Of(schema UI)': 'Múltiplo de',
			'No property matching(schema UI)': 'Ninguna propiedad coincide',
			'Path Parameters(operation page)': 'Parámetros de ruta',
			'Properties(schema UI)': 'Propiedades',
			'Query Parameters(operation page)': 'Parámetros de consulta',
			'Range(schema UI)': 'Rango',
			'Request Body(operation page)': 'Cuerpo de la petición',
			'Response Body(operation page)': 'Cuerpo de la respuesta',
			'Response status(operation page)': 'Estado de la respuesta',
			'Schema variant(schema UI)': 'Variante del esquema',
			'Schema(operation page)': 'Esquema',
			'Scope(security scheme)': 'Alcance',
			'Security scheme(operation page)': 'Esquema de seguridad',
			'Copied Link(schema UI)(aria-label)': 'Enlace copiado',
			'Copy Link(schema UI)(aria-label)': 'Copiar enlace',
			'Show Path(schema UI)(aria-label)': 'Mostrar ruta',
			'Use the {name} type in TypeScript.(TypeScript definitions)': 'Usa el tipo {name} en TypeScript.',
			'Value in(schema UI)': 'Valor en',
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
