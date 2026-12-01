import { V1_ROUTES } from '@templr/api';

/** `/api/v1/templates/[id]/render`: the handlers live in `@templr/api` (`v1/routes.ts`). */
export const { OPTIONS, POST } = V1_ROUTES['/api/v1/templates/[id]/render'];
