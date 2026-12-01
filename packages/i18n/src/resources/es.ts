/**
 * Spanish translations. Typed as {@link Translation}, so a missing or extra
 * key fails to typecheck.
 *
 * @module
 */

import type { Translation } from './en';

export const es: Translation = {
	auth: {
		fields: {
			code: 'Código',
			email: 'Email',
			emailPlaceholder: 'john.doe@example.com',
			name: 'Nombre',
			namePlaceholder: 'John Doe',
		},
		validation: {
			codeInvalid: 'Ingresa el código de {{length}} dígitos.',
			emailInvalid: 'Ingresa un email válido.',
			nameRequired: 'Ingresa tu nombre.',
			nameTooLong: 'Usa como máximo {{max}} caracteres.',
		},
		errors: {
			codeExpired: 'El código expiró. Solicita uno nuevo.',
			codeInvalid: 'El código no es válido.',
			generic: 'Algo salió mal. Inténtalo de nuevo.',
			googleFailed: 'No pudimos iniciar sesión con Google. Inténtalo de nuevo.',
			tooManyAttempts: 'Demasiados intentos. Solicita un código nuevo.',
			tooManyRequests: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
			useEmailCode: 'Esta cuenta inicia sesión con un código por email, no con Google.',
			useGoogle: 'Esta cuenta inicia sesión con Google. Usa "Continuar con Google".',
		},
		or: 'o',
		google: 'Continuar con Google',
		sendCode: 'Enviarme un código',
		backToSignIn: 'Volver a iniciar sesión',
		signIn: {
			title: 'Iniciar sesión',
			description: 'Bienvenido de nuevo a Templr.',
			legal: 'Al continuar, aceptas los <terms>Términos y condiciones</terms> y la <privacy>Política de privacidad</privacy>.',
			noAccount: '¿Aún no tienes cuenta?',
			signUpLink: 'Regístrate',
		},
		signUp: {
			title: 'Crea tu cuenta',
			description: 'Empieza a diseñar emails con Templr.',
			legal: 'Al crear una cuenta, aceptas los <terms>Términos y condiciones</terms> y la <privacy>Política de privacidad</privacy>.',
			hasAccount: '¿Ya tienes cuenta?',
			signInLink: 'Inicia sesión',
		},
		verify: {
			title: 'Revisa tu email',
			description: 'Ingresa el código enviado a {{email}}.',
			submit: 'Verificar',
			resend: 'Enviar un código nuevo',
			codeSent: 'Enviamos un código a {{email}}.',
		},
		missingEmail: {
			title: 'Empieza de nuevo',
			description: 'A este enlace le falta el email.',
		},
	},
	dashboard: {
		title: 'Inicio',
		nav: {
			apiKeys: 'API keys',
			assets: 'Assets',
			dashboard: 'Inicio',
			members: 'Miembros',
			settings: 'Ajustes',
			templates: 'Plantillas',
		},
		commandPalette: {
			trigger: 'Buscar',
			title: 'Paleta de comandos',
			description: 'Busca una página para ir a ella.',
			placeholder: 'Escribe el nombre de una página…',
			empty: 'Sin resultados.',
			navigation: 'Navegación',
		},
		workspace: {
			label: 'Workspace',
			select: 'Selecciona un workspace',
			none: 'Sin workspace',
			switchFailed: 'No pudimos cambiar de workspace. Inténtalo de nuevo.',
			create: 'Crear workspace',
			empty: {
				title: 'Aún no tienes workspaces',
				description: 'Crea un workspace para empezar a diseñar plantillas con tu equipo.',
			},
			form: {
				title: 'Crea un workspace',
				description: 'Los workspaces agrupan las plantillas, assets y miembros de un equipo o cliente.',
				name: 'Nombre',
				namePlaceholder: 'Acme Studio',
				nameRequired: 'Ingresa un nombre.',
				nameTooLong: 'Usa como máximo {{max}} caracteres.',
				slug: 'Slug',
				slugPlaceholder: 'acme-studio',
				slugInvalid: 'Usa de {{min}} a {{max}} letras minúsculas, números y guiones simples.',
				submit: 'Crear workspace',
				created: 'Workspace {{name}} creado.',
				invalid: 'Revisa el nombre y el slug. Puede que el slug ya esté en uso.',
				failed: 'No pudimos crear el workspace. Inténtalo de nuevo.',
			},
		},
		user: {
			theme: 'Tema',
			themes: {
				light: 'Claro',
				dark: 'Oscuro',
				system: 'Sistema',
			},
			language: 'Idioma',
			languages: {
				en: 'Inglés',
				es: 'Español',
			},
			signOut: 'Cerrar sesión',
			signOutFailed: 'No pudimos cerrar tu sesión. Inténtalo de nuevo.',
		},
	},
	templates: {
		title: 'Plantillas',
		create: 'Nueva plantilla',
		search: 'Buscar plantillas',
		actions: 'Acciones',
		loadFailed: 'No pudimos cargar las plantillas. Inténtalo de nuevo.',
		total_one: '{{count}} plantilla',
		total_other: '{{count}} plantillas',
		pagination: 'Páginas de plantillas',
		firstPage: 'Primera página',
		nextPage: 'Página siguiente',
		columns: {
			name: 'Nombre',
			status: 'Estado',
			updated: 'Última edición',
		},
		status: {
			draft: 'Borrador',
			published: 'Publicada · v{{version}}',
		},
		empty: {
			title: 'Aún no hay plantillas',
			description: 'Crea tu primera plantilla de email para empezar a diseñar.',
		},
		noResults: {
			title: 'No se encontraron plantillas',
			description: 'Ningún nombre de plantilla contiene "{{q}}".',
		},
		form: {
			title: 'Nueva plantilla',
			description: 'Ponle un nombre; podrás diseñarla justo después.',
			name: 'Nombre',
			namePlaceholder: 'Email de bienvenida',
			nameRequired: 'Ingresa un nombre.',
			nameTooLong: 'Usa como máximo {{max}} caracteres.',
			submit: 'Crear plantilla',
			created: 'Plantilla {{name}} creada.',
			failed: 'No pudimos crear la plantilla. Inténtalo de nuevo.',
		},
		editor: {
			title: 'Editor',
			placeholder: "Escribe aquí, o pulsa '/' para añadir bloques",
			save: 'Guardar',
			readOnly: 'Solo lectura',
			loadFailed: 'No pudimos cargar la plantilla. Inténtalo de nuevo.',
			invalid: 'La plantilla tiene contenido que no podemos guardar.',
			saveFailed: 'No pudimos guardar el borrador. Inténtalo de nuevo.',
			status: {
				saved: 'Guardado',
				saving: 'Guardando…',
				unsaved: 'Cambios sin guardar',
				error: 'No guardado',
			},
		},
		delete: {
			action: 'Eliminar',
			title: '¿Eliminar {{name}}?',
			description: 'Se eliminan la plantilla y todas sus versiones publicadas. Las apps que la renderizan por la API dejarán de encontrarla.',
			cancel: 'Cancelar',
			confirm: 'Eliminar plantilla',
			done: 'Plantilla {{name}} eliminada.',
			failed: 'No pudimos eliminar la plantilla. Inténtalo de nuevo.',
		},
	},
	invitation: {
		metaTitle: 'Invitación',
		title: 'Únete a {{workspace}}',
		description: '{{inviter}} te invitó a este workspace como {{role}}.',
		accept: 'Aceptar invitación',
		accepted: 'Te uniste a {{workspace}}.',
		acceptFailed: 'No pudimos aceptar la invitación. Inténtalo de nuevo.',
		switchAccount: 'Iniciar sesión con otra cuenta',
		signedOut: {
			title: 'Tienes una invitación',
			description: 'Inicia sesión o crea una cuenta con el email que recibió la invitación para aceptarla.',
			signIn: 'Iniciar sesión',
			signUp: 'Crear una cuenta',
		},
		otherEmail: {
			title: 'Esta invitación es para otro email',
			description: 'Iniciaste sesión como {{email}}. Inicia sesión con el email que recibió la invitación.',
		},
		invalid: {
			title: 'Esta invitación no es válida',
			description: 'Puede que haya expirado, se haya cancelado o ya se haya usado. Pide una nueva invitación.',
		},
		failed: {
			title: 'No pudimos abrir la invitación',
			description: 'Inténtalo de nuevo en un momento.',
		},
	},
	roles: {
		owner: 'propietario',
		admin: 'administrador',
		editor: 'editor',
		viewer: 'lector',
	},
	legal: {
		terms: { title: 'Términos y condiciones' },
		privacy: { title: 'Política de privacidad' },
	},
	metadata: {
		description: 'Editor de plantillas de email self-hosted construido sobre React Email.',
	},
};
