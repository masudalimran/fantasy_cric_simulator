import type { Difficulty } from '../engine/types'
import type { Fixture, MarketState, RawSummary, Season } from './types'
import { scaleOf, struggling } from './club'
import { seasonScore } from './careers'
import { perkSum } from './perkNums'

/**
 * Coins now arrive every match, not once a year: a base match-day payment for both sides (so a losing run never pays
 * nothing), a win bonus, and a crowd-pleasing kicker that makes the win bonus bigger for a genuinely good match to
 * watch (a big margin, a fast finish, plenty of boundaries). A side having a poor season gets its base pay nudged up
 * a little too, in place of the old once-a-year catch-up lump. Tuned against `scripts/careersim.ts`.
 */
export const MATCH_BASE = 5
export const MATCH_WIN_BONUS = 8
/** Extra share of the base match-day payment for a side with a poor season so far (`struggling`, win rate under 45%). */
export const STRUGGLE_BOOST = 0.6
/** Your own struggling boost is scaled by difficulty — easy gives more of a push, legend none — the same way the old once-a-year catch-up did. */
export const CATCH_UP_BY_DIFFICULTY: Record<Difficulty, number> = { easy: 1.6, normal: 1, hard: 0.5, legend: 0 }
/** Winning a final or other knockout match pays this much extra, in place of the old once-a-year title bonus. */
export const TITLE_WIN_BONUS = 6

/** A rough yearly wage bill for a team, from the fees already on record (or a plain guess for anyone not on record yet). */
function billEstimate(m: MarketState, teamId: string): number {
  const squad = m.squads[teamId] ?? []
  const total = squad.reduce((s, id) => s + (m.fees?.[id] ?? 4), 0)
  return total || 40
}

/** How crowd-pleasing the winning side's win was: a bigger margin, a faster finish, or more boundaries, each add a little. */
export function crowdMultiplier(raw: Pick<RawSummary, 'margin' | 'marginValue' | 'ballsLeft' | 'bat'>): number {
  let f = 1
  if (raw.margin === 'runs' && raw.marginValue) f += Math.min(1, raw.marginValue / 120)
  if (raw.margin === 'wickets' && raw.ballsLeft != null) f += Math.min(1, raw.ballsLeft / 60)
  if (raw.margin === 'innings') f += 1.2
  const boundaries = raw.bat.reduce((s, [, , , fours, sixes]) => s + fours + sixes, 0)
  f += Math.min(0.6, boundaries / 40)
  return f
}

/** What each side in this match earns: called with the season as it stood going into the match (so "struggling" reflects the standing before it). */
export function matchPayout(season: Season, raw: RawSummary, fixture: Fixture | undefined): Record<string, number> {
  const m = season.market
  if (!m || !fixture?.homeId || !fixture?.awayId) return {}
  const out: Record<string, number> = {}
  const crowd = raw.winnerId ? crowdMultiplier(raw) : 1
  for (const teamId of [fixture.homeId, fixture.awayId]) {
    const scale = scaleOf(billEstimate(m, teamId))
    const score = seasonScore(season, teamId)
    const mine = teamId === season.myTeamId
    const catchUp = mine ? CATCH_UP_BY_DIFFICULTY[season.difficulty ?? 'normal'] ?? 1 : 1
    // the "Sponsors" family of passive-tree perks (club.5/14/16) used to raise the old once-a-year income; they raise every match-day payment now instead
    const sponsors = mine ? 1 + perkSum(season, 'income') : 1
    const base = MATCH_BASE * scale * (struggling(score) ? 1 + STRUGGLE_BOOST * catchUp : 1) * sponsors
    const win = raw.winnerId === teamId ? MATCH_WIN_BONUS * scale * crowd * sponsors : 0
    const title = raw.winnerId === teamId && fixture.phase === 'knockout' ? TITLE_WIN_BONUS * scale * sponsors : 0
    out[teamId] = Math.round(base + win + title)
  }
  return out
}

/** Coins this team has earned from matches on record this season, recomputed from the results — nothing is stored separately. */
export function seasonEarnings(season: Season, teamId: string): number {
  let total = 0
  for (const f of season.fixtures) {
    const r = season.results[f.id]
    if (!r) continue
    total += matchPayout(season, r as unknown as RawSummary, f)[teamId] ?? 0
  }
  return total
}

/**
 * A career already under way when per-match pay started: its already-played matches this season never earned
 * anything (the old once-a-year payday is gone, and they happened before this code did), so every team is paid,
 * once, exactly what it would have earned per match all along, from the results already on record. A season
 * nobody has played yet has nothing to top up — this is a safe no-op for it, not a special case. Runs once
 * (`season.payoutBackfilled`), the same way `gradePlayedMatches` and the passive-tree reset already do.
 */
export function backfillSeasonPayouts(season: Season): Season {
  if (season.payoutBackfilled || !season.market) return season
  let budgets = { ...season.market.budgets }
  for (const f of season.fixtures) {
    const r = season.results[f.id]
    if (!r || !f.homeId || !f.awayId) continue
    for (const [id, amt] of Object.entries(matchPayout(season, r as unknown as RawSummary, f))) budgets[id] = (budgets[id] ?? 0) + amt
  }
  return { ...season, market: { ...season.market, budgets }, payoutBackfilled: true }
}
