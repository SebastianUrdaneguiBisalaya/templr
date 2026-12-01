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
			email: 'Email',
			emailPlaceholder: 'john.doe@example.com',
			name: 'Name',
			namePlaceholder: 'John Doe',
		},
		validation: {
			codeInvalid: 'Enter the {{length}}-digit code.',
			emailInvalid: 'Enter a valid email.',
			nameRequired: 'Enter your name.',
			nameTooLong: 'Use at most {{max}} characters.',
		},
		errors: {
			codeExpired: 'The code expired. Request a new one.',
			codeInvalid: 'The code is not valid.',
			generic: 'Something went wrong. Please try again.',
			googleFailed: 'We could not sign you in with Google. Please try again.',
			tooManyAttempts: 'Too many attempts. Request a new code.',
			tooManyRequests: 'Too many requests. Wait a moment and try again.',
			useEmailCode: 'This account signs in with an email code, not with Google.',
			useGoogle: 'This account signs in with Google. Use "Continue with Google".',
		},
		or: 'or',
		google: 'Continue with Google',
		sendCode: 'Email me a code',
		backToSignIn: 'Back to sign in',
		signIn: {
			title: 'Sign in',
			description: 'Welcome back to Templr.',
			legal: 'By continuing, you agree to the <terms>Terms and Conditions</terms> and the <privacy>Privacy Policy</privacy>.',
			noAccount: 'No account yet?',
			signUpLink: 'Sign up',
		},
		signUp: {
			title: 'Create your account',
			description: 'Start designing emails with Templr.',
			legal: 'By creating an account, you agree to the <terms>Terms and Conditions</terms> and the <privacy>Privacy Policy</privacy>.',
			hasAccount: 'Already have an account?',
			signInLink: 'Sign in',
		},
		verify: {
			title: 'Check your email',
			description: 'Enter the code sent to {{email}}.',
			submit: 'Verify',
			resend: 'Send a new code',
			codeSent: 'We sent a code to {{email}}.',
		},
		missingEmail: {
			title: 'Start again',
			description: 'This link is missing the email address.',
		},
	},
	dashboard: {
		title: 'Dashboard',
		nav: {
			apiKeys: 'API keys',
			assets: 'Assets',
			dashboard: 'Dashboard',
			members: 'Members',
			settings: 'Settings',
			templates: 'Templates',
		},
		commandPalette: {
			trigger: 'Search',
			title: 'Command palette',
			description: 'Search for a page to go to.',
			placeholder: 'Type a page name…',
			empty: 'No results.',
			navigation: 'Navigation',
		},
		workspace: {
			label: 'Workspace',
			select: 'Select a workspace',
			none: 'No workspace',
			switchFailed: 'We could not switch the workspace. Please try again.',
		},
	},
	legal: {
		terms: { title: 'Terms and Conditions' },
		privacy: { title: 'Privacy Policy' },
	},
	metadata: {
		description: 'Self-hosted email template editor built on React Email.',
	},
};

/** The shape every locale must match. */
export type Translation = typeof en;
