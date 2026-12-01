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
			create: 'Create workspace',
			empty: {
				title: 'No workspaces yet',
				description: 'Create a workspace to start designing templates with your team.',
			},
			form: {
				title: 'Create a workspace',
				description: 'Workspaces keep the templates, assets and members of a team or client.',
				name: 'Name',
				namePlaceholder: 'Acme Studio',
				nameRequired: 'Enter a name.',
				nameTooLong: 'Use at most {{max}} characters.',
				slug: 'Slug',
				slugPlaceholder: 'acme-studio',
				slugInvalid: 'Use {{min}} to {{max}} lowercase letters, digits and single hyphens.',
				submit: 'Create workspace',
				created: 'Workspace {{name}} created.',
				invalid: 'Check the name and slug. The slug may already be in use.',
				failed: 'We could not create the workspace. Please try again.',
			},
		},
		user: {
			theme: 'Theme',
			themes: {
				light: 'Light',
				dark: 'Dark',
				system: 'System',
			},
			language: 'Language',
			languages: {
				en: 'English',
				es: 'Spanish',
			},
			signOut: 'Sign out',
			signOutFailed: 'We could not sign you out. Please try again.',
		},
	},
	templates: {
		title: 'Templates',
		create: 'New template',
		search: 'Search templates',
		actions: 'Actions',
		loadFailed: 'We could not load the templates. Please try again.',
		total_one: '{{count}} template',
		total_other: '{{count}} templates',
		pagination: 'Template pages',
		firstPage: 'First page',
		nextPage: 'Next page',
		columns: {
			name: 'Name',
			status: 'Status',
			updated: 'Last updated',
		},
		status: {
			draft: 'Draft',
			published: 'Published · v{{version}}',
		},
		empty: {
			title: 'No templates yet',
			description: 'Create your first email template to start designing.',
		},
		noResults: {
			title: 'No templates found',
			description: 'No template name contains "{{q}}".',
		},
		form: {
			title: 'New template',
			description: 'Give it a name; you can design it right after.',
			name: 'Name',
			namePlaceholder: 'Welcome email',
			nameRequired: 'Enter a name.',
			nameTooLong: 'Use at most {{max}} characters.',
			submit: 'Create template',
			created: 'Template {{name}} created.',
			failed: 'We could not create the template. Please try again.',
		},
		editor: {
			title: 'Editor',
			placeholder: "Write here, or press '/' for blocks",
			save: 'Save',
			readOnly: 'Read only',
			loadFailed: 'We could not load the template. Please try again.',
			invalid: 'The template has content we cannot save.',
			saveFailed: 'We could not save the draft. Please try again.',
			status: {
				saved: 'Saved',
				saving: 'Saving…',
				unsaved: 'Unsaved changes',
				error: 'Not saved',
			},
		},
		delete: {
			action: 'Delete',
			title: 'Delete {{name}}?',
			description: 'The template and all its published versions are deleted. Apps that render it through the API will stop finding it.',
			cancel: 'Cancel',
			confirm: 'Delete template',
			done: 'Template {{name}} deleted.',
			failed: 'We could not delete the template. Please try again.',
		},
	},
	invitation: {
		metaTitle: 'Invitation',
		title: 'Join {{workspace}}',
		description: '{{inviter}} invited you to this workspace as {{role}}.',
		accept: 'Accept invitation',
		accepted: 'You joined {{workspace}}.',
		acceptFailed: 'We could not accept the invitation. Please try again.',
		switchAccount: 'Sign in with another account',
		signedOut: {
			title: 'You have an invitation',
			description: 'Sign in or create an account with the email that received the invitation to accept it.',
			signIn: 'Sign in',
			signUp: 'Create an account',
		},
		otherEmail: {
			title: 'This invitation is for another email',
			description: 'You are signed in as {{email}}. Sign in with the email that received the invitation.',
		},
		invalid: {
			title: 'This invitation is not valid',
			description: 'It may have expired, been cancelled or already been used. Ask for a new invitation.',
		},
		failed: {
			title: 'We could not open the invitation',
			description: 'Please try again in a moment.',
		},
	},
	roles: {
		owner: 'owner',
		admin: 'admin',
		editor: 'editor',
		viewer: 'viewer',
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
