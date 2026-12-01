import type { Moment } from './MomentOverlay'

/**
 * Same-ball events that belong together: instead of stacking two or three screens in a row, the one worth watching (`base`)
 * keeps playing and the other (`addons`) folds onto it as a small badge (see `ExtraBadge` in MomentOverlay.tsx). Whichever
 * one actually turns up first for a given ball still wins when a pair is listed in both directions (see `misscast`/`deliverycast`).
 */
export interface MergeRule { base: Moment['kind']; addons: Moment['kind'][] }
export const MERGE_RULES: MergeRule[] = [
  // a dismissal's replay absorbs everything else that belongs to it: the review or run-out check that preceded it, a challenge,
  // the Nelson/pair/stand-broken extra, a hat-trick or five-wicket haul, a season bowling record, and the delivery that caused it
  { base: 'replay', addons: ['runout', 'review', 'challenge', 'challengewon', 'wicketfx', 'hattrick', 'haul', 'record', 'deliverycast'] },
  // a six absorbs the fifty/hundred it brought up, nervous-nineties relief, a no ball, a record, and the delivery (a dragon ball hit for six)
  { base: 'six', addons: ['milestone', 'tension', 'noball', 'deliverycast', 'record'] },
  // a fifty/hundred absorbs a partnership milestone reached the same ball, and a record
  { base: 'milestone', addons: ['partnership', 'record'] },
  // a four absorbs the wide, bye or no ball that it came from
  { base: 'fourcast', addons: ['extracast', 'noball'] },
  // a close call and a notable delivery (yorker, beamer, swing, turn): whichever is queued first for the ball keeps the screen
  { base: 'misscast', addons: ['deliverycast'] },
  { base: 'deliverycast', addons: ['misscast'] },
]

/** Folds `addon`'s headline (and up to two of its lines) onto `base`, which keeps its own screen untouched otherwise. */
export function foldMoment(base: Moment, addon: Moment): Moment {
  const extraChip = base.extraChip ? `${base.extraChip} · ${addon.title}` : addon.title
  const extraLines = [...(base.extraLines ?? []), ...(addon.lines ?? [])].slice(0, 2)
  return { ...base, extraChip, extraLines }
}

/** Is `m` an addon of something already waiting for the same ball? Returns its index in `waiting`, or null. */
export function findMergeTarget(m: Moment, waiting: Moment[]): number | null {
  for (const rule of MERGE_RULES) {
    if (!rule.addons.includes(m.kind)) continue
    const idx = waiting.findIndex((q) => q.kind === rule.base)
    if (idx >= 0) return idx
  }
  return null
}

/** Which of the moments already waiting for the same ball does `m` (as a base) absorb? Best effort, in `waiting` order. */
export function findAbsorbed(m: Moment, waiting: Moment[]): number[] {
  const out: number[] = []
  for (const rule of MERGE_RULES) {
    if (rule.base !== m.kind) continue
    waiting.forEach((q, i) => { if (rule.addons.includes(q.kind) && !out.includes(i)) out.push(i) })
  }
  return out
}

/** A strategic timeout already claims this ball: an unrelated chart, talk or cheer screen would only clash with it. */
export function clashesWithTimeout(m: Moment, waiting: Moment[]): boolean {
  if (m.kind !== 'stadium' && m.kind !== 'cheer' && m.kind !== 'ambient') return false
  if (m.title === 'STRATEGIC TIMEOUT') return false
  return waiting.some((q) => q.kind === 'timeout' || (q.kind === 'stadium' && q.title === 'STRATEGIC TIMEOUT'))
}
