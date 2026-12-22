import type { LegalDocuments } from './types';

/** The legal documents in English. */
export const legalEn: LegalDocuments = {
	terms: {
		title: 'Terms and Conditions',
		description: 'The rules that apply when you visit this website, use Templr or join the waitlist for the paid hosted version.',
		updated: '2026-12-21',
		highlights: [
			{ title: 'Self-hosted only, for now', text: 'Today Templr is available only as software you run yourself. The hosted version and its paid plans are not on sale yet.' },
			{ title: 'Prices are a reference', text: 'The prices on the landing page show what the paid plans are expected to cost. They are not an offer, and nothing is charged today.' },
			{ title: 'Free for non-commercial use', text: 'The app is licensed under PolyForm Noncommercial 1.0.0. Commercial use needs a paid plan. The SDKs are MIT.' },
			{ title: 'Payments go through Mercado Pago', text: 'When paid plans exist, every payment is processed by Mercado Pago. Templr never sees or stores your card.' },
		],
		sections: [
			{
				id: 'who-we-are',
				title: 'Who we are and what Templr is',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr is an email template editor built on React Email. It is an independent, personal project, not a company. It is created and maintained by Sebastian Marat Urdanegui Bisalaya (“the author”, “we”, “us”), a natural person based in Peru. This website presents the project and its documentation.',
					},
					{
						type: 'paragraph',
						text: 'Templr does not send your emails. It designs and renders templates; you send them with the provider of your choice. Its own mailing only covers platform emails such as sign-in codes, invitations and notifications.',
					},
				],
			},
			{
				id: 'acceptance',
				title: 'Acceptance of these terms',
				blocks: [
					{
						type: 'paragraph',
						text: 'By visiting this website, creating an account, joining the waitlist or using Templr, you agree to these Terms and Conditions and to the Privacy Policy. If you do not agree, do not use them.',
					},
					{
						type: 'paragraph',
						text: 'You declare that you are of legal age under the law that applies to you (18 in Peru) and that you have the capacity to enter into this agreement. If you act on behalf of a company or an organization, you declare that you are authorized to bind it.',
					},
				],
			},
			{
				id: 'availability',
				title: 'What is available today',
				blocks: [
					{
						type: 'paragraph',
						text: 'At this time the only available version of Templr is the public self-hosted one: you download the source code, run it on your own infrastructure and operate it yourself.',
					},
					{
						type: 'paragraph',
						text: 'The hosted version (Templr Cloud) and its paid plans are not available yet. The prices shown on the landing page are indicative. They may change before launch, they are not an offer to sell and they do not create any obligation for either party.',
					},
					{
						type: 'paragraph',
						text: 'You can join a waitlist to be told when the hosted version launches. Joining the waitlist is free, creates no commitment to buy and can be undone at any time.',
					},
					{ type: 'note', text: 'Until the hosted version launches, nothing on this website is charged and no payment is collected.' },
				],
			},
			{
				id: 'license',
				title: 'The software license',
				blocks: [
					{ type: 'paragraph', text: 'Templr is source-available. The license, not these terms, governs what you may do with the code:' },
					{
						type: 'list',
						items: [
							'The app (every file of the repository except the SDKs) is licensed under the PolyForm Noncommercial License 1.0.0. You may use, copy and modify it for noncommercial purposes: personal use, research, hobby projects, and use by charities, educational institutions and similar noncommercial organizations.',
							'Commercial use is not covered by that license. If you want to use Templr for a business, for client work or to offer it as a service, you need the paid commercial offering (Templr Cloud), once it is available, or a separate written agreement with the author.',
							'The SDKs (TypeScript, Python and Go, in the `sdks` folder) are licensed under the MIT License, which also allows commercial use.',
							'Every copy you share must include the license text and the `Required Notice` lines that come with the software.',
						],
					},
					{ type: 'paragraph', text: 'The full license text is in the LICENSE file of the repository. If this summary and the license differ, the license prevails.' },
				],
			},
			{
				id: 'license-breach',
				title: 'What happens if you break the license',
				blocks: [
					{
						type: 'paragraph',
						text: 'Using Templr outside what the license allows, for example for commercial purposes without a commercial agreement, is a breach of the license and an infringement of the author’s copyright. The consequences are:',
					},
					{
						type: 'list',
						items: [
							'The author may notify you in writing. Under the license, your rights can continue only if you come into full compliance and correct past violations within 32 days of receiving the notice. Otherwise, all your licenses end immediately.',
							'Once the license ends, you must stop using, copying, modifying and distributing the software, and delete the copies you hold.',
							'The author may claim damages and the cessation of the infringement, and may use the remedies that Peruvian law and the law of any other competent jurisdiction give to the holder of the rights, including those of the Copyright Law (Legislative Decree 822), injunctions and the compensation of the losses suffered.',
							'Distributing the software to third parties without the required notices, or presenting the work as your own, is also an infringement.',
						],
					},
					{ type: 'paragraph', text: 'If you are unsure whether your use is noncommercial, ask before you start. We are happy to help.' },
				],
			},
			{
				id: 'accounts',
				title: 'Accounts and acceptable use',
				blocks: [
					{
						type: 'paragraph',
						text: 'Where an account is offered, you sign in with an email code or with Google. You are responsible for the access to your email and for everything done through your account and your API keys. Keep your API keys secret and revoke any that may have leaked.',
					},
					{ type: 'paragraph', text: 'You agree not to:' },
					{
						type: 'list',
						items: [
							'use Templr to break the law, to send spam or unsolicited mass email, or to deceive or defraud people;',
							'attempt to access data of other users or workspaces, or to bypass security, rate limits or permissions;',
							'upload content that infringes the rights of others, that is malicious, or that you are not allowed to share;',
							'overload, scan or interfere with the service, or reverse engineer it beyond what the license allows;',
							'resell or sublicense access to the service without a written agreement.',
						],
					},
				],
			},
			{
				id: 'your-content',
				title: 'Your content',
				blocks: [
					{
						type: 'paragraph',
						text: 'Your templates, components, images and the rest of the content you create remain yours. You grant us only the limited permission needed to store, process and render them to provide the service to you.',
					},
					{
						type: 'paragraph',
						text: 'You are responsible for your content and for having the rights to use it, including the emails you send with the templates and the compliance of those emails with anti-spam, consent and data protection laws.',
					},
				],
			},
			{
				id: 'self-hosting',
				title: 'If you self-host Templr',
				blocks: [
					{
						type: 'paragraph',
						text: 'When you run Templr on your own infrastructure, you are the operator of that instance. You are responsible for its security, backups, updates, availability and legal compliance, including the data protection duties toward the people whose data you store in it.',
					},
					{
						type: 'paragraph',
						text: 'The author does not receive the data of self-hosted instances and has no access to them. The privacy policy of this website does not apply to your instance: you must publish your own. You can point the sign-in notice of your instance to your own pages.',
					},
				],
			},
			{
				id: 'payments',
				title: 'Paid plans and payments',
				blocks: [
					{
						type: 'paragraph',
						text: 'This section applies once paid plans are on sale. All payments are processed by Mercado Pago, under its own security system and terms. Templr does not receive, see or store your card number or other payment credentials; it only receives the result of the payment and its identifier.',
					},
					{
						type: 'paragraph',
						text: 'Before you pay, you will see the plan, the price, the currency, the billing period and the taxes. Prices may change for future periods with prior notice. Cancellation, refunds and withdrawal rights will follow the Peruvian consumer protection law (Law 29571) and will be explained at checkout.',
					},
				],
			},
			{
				id: 'third-parties',
				title: 'Third-party services',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr works with services you choose or that support it, such as Google for sign-in, your mail provider, an S3-compatible bucket for images and Mercado Pago for payments. Those services have their own terms and privacy policies, and we are not responsible for them.',
					},
					{
						type: 'paragraph',
						text: 'If you accept analytics cookies, this website also uses Google Tag Manager and Google Analytics to measure how it is used. They are off until you accept them, and you can change your choice at any time from the footer. The Cookies section of the Privacy Policy explains what they do.',
					},
				],
			},
			{
				id: 'intellectual-property',
				title: 'Intellectual property',
				blocks: [
					{
						type: 'paragraph',
						text: 'The name Templr, its logo, the design of this website and the documentation belong to the author, except where the license of the repository says otherwise. These terms do not give you any right over them beyond what the license grants.',
					},
				],
			},
			{
				id: 'warranty',
				title: 'No warranty',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr is provided “as is” and “as available”, without warranties of any kind, express or implied, to the extent that the law allows. We do not promise that it will be uninterrupted, free of errors or fit for a particular purpose, or that the emails you render will display the same in every email client.',
					},
				],
			},
			{
				id: 'liability',
				title: 'Limitation of liability',
				blocks: [
					{
						type: 'paragraph',
						text: 'To the extent that the law allows, the author is not liable for indirect or consequential damages, loss of profits, loss of data or business interruption arising from the use of Templr or from the impossibility to use it.',
					},
					{
						type: 'paragraph',
						text: 'Nothing in these terms excludes or limits liability that cannot be excluded under Peruvian law, such as liability for willful misconduct or gross negligence, or the rights that the law gives to consumers.',
					},
				],
			},
			{
				id: 'termination',
				title: 'Suspension and termination',
				blocks: [
					{
						type: 'paragraph',
						text: 'You can stop using Templr and delete your account at any time. We may suspend or end access to the hosted service if you breach these terms or the law, or if it is needed to protect the service and other users, and we will tell you why whenever it is possible. The sections that by their nature must survive, such as the license, intellectual property and liability, remain in force.',
					},
				],
			},
			{
				id: 'changes',
				title: 'Changes to these terms',
				blocks: [
					{
						type: 'paragraph',
						text: 'We may update these terms, for example when the hosted version launches. The date at the top shows the last update. If a change is material, we will announce it on this website and, where we have your email, by email before it applies. Using Templr after the change means you accept it.',
					},
				],
			},
			{
				id: 'law',
				title: 'Governing law and disputes',
				blocks: [
					{
						type: 'paragraph',
						text: 'These terms are governed by the laws of the Republic of Peru. We prefer to solve any dispute by talking first: write to us and we will try to reach an agreement.',
					},
					{
						type: 'paragraph',
						text: 'If it is not possible, the courts of the city of Lima, Peru, are competent, without prejudice to the rights that the law gives to consumers to go to their own courts or to INDECOPI, the Peruvian consumer protection authority.',
					},
				],
			},
			{
				id: 'contact',
				title: 'Contact',
				blocks: [
					{
						type: 'paragraph',
						text: 'For any question about these terms, write to the author, Sebastian Marat Urdanegui Bisalaya, at sebasurdanegui@gmail.com (website: https://sebastianurdanegui.com), or open a conversation in the project repository on GitHub. For security reports, follow the Security Policy of the repository.',
					},
				],
			},
		],
	},
	privacy: {
		title: 'Privacy Policy',
		description: 'What personal data this website and Templr handle, why, who sees it and how you can control it, under Peruvian law.',
		updated: '2026-12-21',
		highlights: [
			{
				title: 'We collect little',
				text: 'On this website we use a language cookie and, only if you accept, Google Analytics to measure how the page is used. We do not sell your data and we do not run advertising trackers.',
			},
			{ title: 'Your instance, your data', text: 'If you self-host Templr, your data stays on your servers. The author does not receive it.' },
			{ title: 'Cards never reach us', text: 'Payments are processed by Mercado Pago. We never see or store your card details.' },
			{ title: 'You are in control', text: 'You can access, correct, update or delete your data and withdraw your consent, under Peruvian Law 29733.' },
		],
		sections: [
			{
				id: 'controller',
				title: 'Who is responsible for your data',
				blocks: [
					{
						type: 'paragraph',
						text: 'The person responsible for the processing of the personal data described here is Sebastian Marat Urdanegui Bisalaya (“the author”, “we”, “us”), from Peru, in accordance with the Personal Data Protection Law (Law 29733) and its regulations.',
					},
					{ type: 'paragraph', text: 'You can contact us at sebasurdanegui@gmail.com or through https://sebastianurdanegui.com.' },
				],
			},
			{
				id: 'scope',
				title: 'What this policy covers',
				blocks: [
					{
						type: 'paragraph',
						text: 'This policy covers this website, the waitlist, and the hosted version of Templr once it is available. It does not cover self-hosted instances: whoever runs an instance is the one responsible for the data stored in it and must publish their own policy.',
					},
				],
			},
			{
				id: 'data',
				title: 'The data we handle',
				blocks: [
					{ type: 'paragraph', text: 'Depending on what you do, we may handle:' },
					{
						type: 'list',
						items: [
							'Website: your preferred language, kept in a cookie so the page opens in it, the technical data that any web server records, such as the IP address, the browser and the date of the request, and, only if you accept analytics cookies, the data that Google Analytics collects about how you use the landing page (see Cookies).',
							'Waitlist: the email address you give us to be told when the hosted version launches, your name if you add it, the language of the page and the date you joined. They are stored in a private Google Sheet.',
							'Account: your email address, your name and your profile picture when you sign in with Google, and the sign-in codes we send you. We do not use passwords.',
							'Sessions and security: the IP address and the browser of your sessions, and an audit log of the actions done in a workspace (who did what and when).',
							'Your workspace content: templates, components, brand kits, images, variables and the members and roles of the workspace.',
							'API keys: only a hash of each key is stored, never the key itself, together with its scope and expiration.',
							'Payments: when paid plans exist, the plan, the amount, the status and the identifier of the payment that Mercado Pago gives us. We do not receive your card data.',
						],
					},
				],
			},
			{
				id: 'purposes',
				title: 'Why we use it',
				blocks: [
					{ type: 'paragraph', text: 'We use personal data only for these purposes, and not for others that are incompatible with them:' },
					{
						type: 'list',
						items: [
							'to provide the service: sign you in, run workspaces, store and render your templates;',
							'to send platform emails: sign-in codes, invitations and security notifications;',
							'to tell you about the launch of the hosted version, if you joined the waitlist;',
							'to keep the service secure, prevent abuse and fix errors;',
							'to process payments and meet our legal duties, once plans are on sale;',
							'to answer your requests and meet our legal obligations.',
						],
					},
					{
						type: 'paragraph',
						text: 'We rely on your consent, on the need to carry out the agreement you ask for, and on the duties that the law imposes on us. Where we rely on your consent, you can withdraw it at any time.',
					},
				],
			},
			{
				id: 'principles',
				title: 'Principles we follow',
				blocks: [
					{
						type: 'paragraph',
						text: 'We follow the principles of Law 29733: legality, consent, purpose, proportionality, quality, security, availability of legal remedy and an adequate level of protection. We collect only what we need, we keep it accurate and we protect it.',
					},
				],
			},
			{
				id: 'payments',
				title: 'Payments and Mercado Pago',
				blocks: [
					{
						type: 'paragraph',
						text: 'All payment processing is done by Mercado Pago, under its own security system and privacy policy. When you pay, you enter your card or account details directly in Mercado Pago’s secure environment, not in Templr.',
					},
					{
						type: 'note',
						text: 'Templr never receives, sees or stores card numbers, security codes or other payment credentials. We only receive the status and the identifier of the payment, to activate your plan.',
					},
				],
			},
			{
				id: 'sharing',
				title: 'Who we share it with',
				blocks: [
					{ type: 'paragraph', text: 'We do not sell your personal data. We share it only with providers that help us run the service, under their own terms and only for what is needed:' },
					{
						type: 'list',
						items: [
							'Google, which stores the waitlist in a private Google Sheet on our behalf.',
							'Google, if you choose to sign in with it, and Google Analytics and Google Tag Manager, only if you accept analytics cookies on the website.',
							'Mercado Pago, to process payments.',
							'The mail provider that sends the platform emails.',
							'The hosting, database and storage providers where the service runs.',
							'Authorities, when the law requires it or a valid order is received.',
						],
					},
				],
			},
			{
				id: 'transfers',
				title: 'International transfers',
				blocks: [
					{
						type: 'paragraph',
						text: 'Some of our providers may process data in other countries. When that happens, we make sure that the destination offers an adequate level of protection or that the transfer is protected by the guarantees that Peruvian law requires.',
					},
				],
			},
			{
				id: 'retention',
				title: 'How long we keep it',
				blocks: [
					{
						type: 'paragraph',
						text: 'We keep personal data while your account is active or the purpose that justified it lasts. Waitlist emails are kept until the launch notice is sent or you ask to be removed. Audit events are kept for the period that applies to the plan. When you delete content or your account, it stops being visible and we remove it from our systems within a reasonable period, except what we must keep by law.',
					},
				],
			},
			{
				id: 'security',
				title: 'How we protect it',
				blocks: [
					{
						type: 'paragraph',
						text: 'We apply technical and organizational measures to protect your data: encrypted connections, hashed API keys, sign-in without passwords, access control by workspace and role, and an audit log. No system is completely secure, so we also ask you to protect your email account and your API keys. If we find a breach that affects your rights, we will tell you and the authority as the law requires.',
					},
				],
			},
			{
				id: 'cookies',
				title: 'Cookies',
				blocks: [
					{
						type: 'paragraph',
						text: 'We use two kinds of cookies. The necessary ones are always on: one that remembers your language, the session cookie that keeps you signed in, and the one that remembers your cookie choice. Analytics cookies are off until you accept them.',
					},
					{
						type: 'paragraph',
						text: 'Analytics cookies exist only on the landing page and on these legal pages, never in the app or in the documentation. When you accept them, we load Google Tag Manager and Google Analytics (Google LLC) to count visits and to see which sections are viewed and which buttons are clicked, so we can improve the page. We do not send your name, your email or any account data to Google. Google may set its own cookies, such as `_ga`, and receives technical data such as your IP address and your browser; that data may be processed in other countries, as explained in International transfers. See Google’s privacy policy at policies.google.com/privacy.',
					},
					{
						type: 'paragraph',
						text: 'We ask for your consent with a banner in the bottom-left corner of the page. You can accept all, reject all or choose in Preferences. Your choice is saved in your browser, not on our servers. You can change it at any time with the “Cookie preferences” link in the footer of the page, and withdraw it as easily as you gave it. You can also delete or block cookies in your browser; if you block the necessary ones, some parts of the service may not work.',
					},
				],
			},
			{
				id: 'rights',
				title: 'Your rights',
				blocks: [
					{ type: 'paragraph', text: 'Under Law 29733 and its regulations you have the right to:' },
					{
						type: 'list',
						items: [
							'be informed about how your data is processed;',
							'access the data we hold about you;',
							'update, include and rectify it when it is inaccurate or incomplete;',
							'delete it (cancellation or suppression) when it is no longer needed or when you withdraw your consent;',
							'object to its processing for legitimate reasons;',
							'withdraw your consent at any time, without retroactive effect.',
						],
					},
					{
						type: 'paragraph',
						text: 'To exercise them, write to us at sebasurdanegui@gmail.com and tell us what you ask and how to identify you. We answer within the periods that Peruvian law sets. Exercising your rights is free.',
					},
				],
			},
			{
				id: 'complaints',
				title: 'If you are not satisfied',
				blocks: [
					{
						type: 'paragraph',
						text: 'If you think we did not respect your rights, you can file a complaint with the National Authority for Personal Data Protection (Autoridad Nacional de Protección de Datos Personales), part of the Ministry of Justice and Human Rights of Peru. We would appreciate the chance to solve it with you first.',
					},
				],
			},
			{
				id: 'minors',
				title: 'Minors',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr is not meant for people under 18. We do not knowingly collect their data. If you think a minor gave us their data, tell us and we will delete it.',
					},
				],
			},
			{
				id: 'changes',
				title: 'Changes to this policy',
				blocks: [
					{
						type: 'paragraph',
						text: 'We may update this policy, for example when the hosted version launches or when the law changes. The date at the top shows the last update. If the change is material, we will announce it on this website and, where we have your email, by email.',
					},
				],
			},
			{
				id: 'contact',
				title: 'Contact',
				blocks: [
					{
						type: 'paragraph',
						text: 'For any question about this policy or your data, write to the author, Sebastian Marat Urdanegui Bisalaya, at sebasurdanegui@gmail.com (website: https://sebastianurdanegui.com).',
					},
				],
			},
		],
	},
};
