import { V1_ROUTES } from '@templr/api';

/** `/api/v1/templates/[id]`: the handlers live in `@templr/api` (`v1/routes.ts`). */
export const { GET, OPTIONS, PATCH } = V1_ROUTES['/api/v1/templates/[id]'];
