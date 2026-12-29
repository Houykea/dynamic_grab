import type { Request } from '@/lib/api'

/** The request to show at the top: the newest one, unless the driver cancelled it. */
export const currentOf = (requests: Request[]) => (requests[0] && requests[0].stage !== 'cancelled' ? requests[0] : null)
/** Still waiting for an answer or for the EV: only one of these at a time. */
export const inProgress = (r: Request | null) => !!r && !['declined', 'active', 'stopped', 'returned'].includes(r.stage)
