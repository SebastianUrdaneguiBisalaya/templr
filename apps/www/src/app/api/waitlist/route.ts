import { createSheetsWriter, createWaitlist, sheetsConfigFromEnv, signupSchema, type Waitlist, type WaitlistErrorCode } from '@templr/waitlist';

const STATUS: Readonly<Record<WaitlistErrorCode, number>> = {
	invalid_configuration: 503,
	rate_limited: 429,
	transport_error: 502,
	unauthorized: 502,
	validation_error: 400,
};

/** Kept between requests, so the rate limit counts them. */
let waitlist: Waitlist | undefined;

/** The answer of a failure: only its code, never the details. */
function errorResponse(code: WaitlistErrorCode): Response {
	return Response.json({ code }, { status: STATUS[code] });
}

/** Adds the email of the waitlist form to the private Google Sheet. */
export async function POST(request: Request): Promise<Response> {
	const input = signupSchema.safeParse(await request.json().catch(() => null));
	if (!input.success) return errorResponse('validation_error');

	if (!waitlist) {
		const config = sheetsConfigFromEnv();
		if (!config.ok) {
			console.error(config.error.message);
			return errorResponse(config.error.code);
		}
		waitlist = createWaitlist(createSheetsWriter(config.data));
	}

	// The host's proxy puts the client's address first.
	const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous';
	const result = await waitlist.join(input.data, clientIp);
	if (result.ok) return Response.json({ joined: true }, { status: 201 });
	if (result.error.code !== 'rate_limited') console.error(result.error.message);
	return errorResponse(result.error.code);
}
