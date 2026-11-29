import { auth } from '@templr/auth';
import { toNextJsHandler } from 'better-auth/next-js';

/**
 * Better Auth endpoints (`/api/auth/*`): Google sign-in, email OTP sign-in,
 * session and sign-out. The flows are configured in `@templr/auth`.
 */
export const { GET, POST } = toNextJsHandler(auth);
