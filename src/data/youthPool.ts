import type { Player } from '../types'
import youth from './youth.json'

/** An unsigned young player: today's ratings, the most he could grow into (hidden in the sim, hinted in the market), and his show. */
export interface YouthPlayer extends Player { potential: number; series: string }

export const YOUTH: YouthPlayer[] = youth as unknown as YouthPlayer[]
export const YOUTH_BY_ID = new Map(YOUTH.map((p) => [p.id, p]))

/**
 * Is this a youth-origin player, by any route: the original youth pool, an academy graduate (`gy-*` ids), or anyone
 * else carrying a hidden `potential` (a scouted prodigy, say)? The one shared definition `season/careers.ts`'s
 * `isYouth` and `season/progression.ts`'s `inAcademy` both build on, so "youth" means the same thing everywhere.
 */
export const isYouthOrigin = (p: { id: string; potential?: number }): boolean => YOUTH_BY_ID.has(p.id) || p.id.startsWith('gy-') || p.potential !== undefined
