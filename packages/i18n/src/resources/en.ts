/**
 * English translations: the reference resource. Its shape types every key, so
 * `es` must have exactly the same keys.
 *
 * @module
 */

export const en = {
	auth: {
		fields: {
			code: 'Code',
			confirmPassword: 'Confirm password',
			email: 'Email',
			emailPlaceholder: 'you@example.com',
			name: 'Name',
			namePlaceholder: 'Ada Lovelace',
			newPassword: 'New password',
			password: 'Password',
		},
		validation: {
			codeInvalid: 'Enter the {{length}}-digit code.',
			emailInvalid: 'Enter a valid email.',
			nameRequired: 'Enter your name.',
			passwordMismatch: 'The passwords do not match.',
			passwordRequired: 'Enter your password.',
			passwordTooLong: 'Use at most {{max}} characters.',
			passwordTooShort: 'Use at least {{min}} characters.',
		},
		errors: {
			codeExpired: 'The code expired. Request a new one.',
			codeInvalid: 'The code is not valid.',
			generic: 'Something went wrong. Please try again.',
			invalidCredentials: 'The email or password is incorrect.',
			passwordTooLong: 'The password is too long.',
			passwordTooShort: 'The password is too short.',
			tooManyAttempts: 'Too many attempts. Request a new code.',
			tooManyRequests: 'Too many requests. Wait a moment and try again.',
			userExists: 'An account with this email already exists.',
		},
		or: 'or',
		google: 'Continue with Google',
		signIn: {
			title: 'Sign in',
			description: 'Welcome back to Templr.',
			submit: 'Sign in',
			withCode: 'Email me a sign-in code',
			forgotPassword: 'Forgot your password?',
			noAccount: 'No account yet?',
			signUpLink: 'Sign up',
		},
		signUp: {
			title: 'Create your account',
			description: 'Start designing emails with Templr.',
			submit: 'Create account',
			hasAccount: 'Already have an account?',
			signInLink: 'Sign in',
		},
		forgotPassword: {
			title: 'Forgot your password?',
			description: 'We will email you a code to reset it.',
			submit: 'Send code',
			backToSignIn: 'Back to sign in',
		},
		resetPassword: {
			title: 'Reset your password',
			description: 'Enter the code sent to {{email}} and your new password.',
			submit: 'Reset password',
			success: 'Your password was reset. Sign in with your new password.',
			backToSignIn: 'Back to sign in',
		},
		verify: {
			title: 'Check your email',
			description: 'Enter the code sent to {{email}}.',
			submit: 'Verify',
			resend: 'Send a new code',
			codeSent: 'We sent a code to {{email}}.',
			backToSignIn: 'Back to sign in',
		},
		missingEmail: {
			title: 'Start again',
			description: 'This link is missing the email address.',
		},
	},
	metadata: {
		description: 'Self-hosted email template editor built on React Email.',
	},
};

/** The shape every locale must match. */
export type Translation = typeof en;
