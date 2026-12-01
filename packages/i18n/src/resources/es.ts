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
			confirmPassword: 'Confirmar contraseña',
			email: 'Email',
			emailPlaceholder: 'tu@ejemplo.com',
			name: 'Nombre',
			namePlaceholder: 'Ada Lovelace',
			newPassword: 'Nueva contraseña',
			password: 'Contraseña',
		},
		validation: {
			codeInvalid: 'Ingresa el código de {{length}} dígitos.',
			emailInvalid: 'Ingresa un email válido.',
			nameRequired: 'Ingresa tu nombre.',
			passwordMismatch: 'Las contraseñas no coinciden.',
			passwordRequired: 'Ingresa tu contraseña.',
			passwordTooLong: 'Usa como máximo {{max}} caracteres.',
			passwordTooShort: 'Usa al menos {{min}} caracteres.',
		},
		errors: {
			codeExpired: 'El código expiró. Solicita uno nuevo.',
			codeInvalid: 'El código no es válido.',
			generic: 'Algo salió mal. Inténtalo de nuevo.',
			invalidCredentials: 'El email o la contraseña son incorrectos.',
			passwordTooLong: 'La contraseña es demasiado larga.',
			passwordTooShort: 'La contraseña es demasiado corta.',
			tooManyAttempts: 'Demasiados intentos. Solicita un código nuevo.',
			tooManyRequests: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
			userExists: 'Ya existe una cuenta con este email.',
		},
		or: 'o',
		google: 'Continuar con Google',
		signIn: {
			title: 'Iniciar sesión',
			description: 'Bienvenido de nuevo a Templr.',
			submit: 'Iniciar sesión',
			withCode: 'Enviarme un código de acceso',
			forgotPassword: '¿Olvidaste tu contraseña?',
			noAccount: '¿Aún no tienes cuenta?',
			signUpLink: 'Regístrate',
		},
		signUp: {
			title: 'Crea tu cuenta',
			description: 'Empieza a diseñar emails con Templr.',
			submit: 'Crear cuenta',
			hasAccount: '¿Ya tienes cuenta?',
			signInLink: 'Inicia sesión',
		},
		forgotPassword: {
			title: '¿Olvidaste tu contraseña?',
			description: 'Te enviaremos un código por email para restablecerla.',
			submit: 'Enviar código',
			backToSignIn: 'Volver a iniciar sesión',
		},
		resetPassword: {
			title: 'Restablece tu contraseña',
			description: 'Ingresa el código enviado a {{email}} y tu nueva contraseña.',
			submit: 'Restablecer contraseña',
			success: 'Tu contraseña se restableció. Inicia sesión con tu nueva contraseña.',
			backToSignIn: 'Volver a iniciar sesión',
		},
		verify: {
			title: 'Revisa tu email',
			description: 'Ingresa el código enviado a {{email}}.',
			submit: 'Verificar',
			resend: 'Enviar un código nuevo',
			codeSent: 'Enviamos un código a {{email}}.',
			backToSignIn: 'Volver a iniciar sesión',
		},
		missingEmail: {
			title: 'Empieza de nuevo',
			description: 'A este enlace le falta el email.',
		},
	},
	metadata: {
		description: 'Editor de plantillas de email self-hosted construido sobre React Email.',
	},
};
