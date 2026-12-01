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
	},
	legal: {
		terms: { title: 'Términos y condiciones' },
		privacy: { title: 'Política de privacidad' },
	},
	metadata: {
		description: 'Editor de plantillas de email self-hosted construido sobre React Email.',
	},
};
