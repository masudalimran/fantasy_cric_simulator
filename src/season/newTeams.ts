import { overall } from '../data/builders'
import { Rng } from '../engine/rng'
import { YOUTH, type YouthPlayer } from '../data/youthPool'
import type { Team } from '../types'

/**
 * A career's world grows: two brand-new anime teams join the league each season, for its first ten seasons (20 in
 * all), built from youth-pool players nobody has signed, from a franchise nobody already has a team for — the same
 * franchise where possible, so a team feels like it belongs together. Once there is no unused franchise left with
 * enough unsigned players, nothing more is added (a long career just stops growing this way, quietly).
 */
export const NEW_TEAM_SEASONS = 10
export const NEW_TEAMS_PER_SEASON = 2
/** A franchise needs at least this many unsigned players of its own before it is offered as a new team. */
const MIN_SERIES_SIZE = 11
/** A new team's squad is this big (or everyone the franchise has, if fewer), same cap as any other squad. */
const SQUAD_SIZE = 18

const PALETTE: [string, string][] = [
  ['#ef4444', '#1f2937'], ['#3b82f6', '#0f172a'], ['#10b981', '#052e16'], ['#f59e0b', '#1c1917'],
  ['#8b5cf6', '#1e1b2e'], ['#ec4899', '#1a1025'], ['#06b6d4', '#082f33'], ['#f97316', '#201409'],
  ['#84cc16', '#14230a'], ['#6366f1', '#161a3a'], ['#14b8a6', '#042f2e'], ['#d946ef', '#28092e'],
]
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-+|-+$)/g, '') || 'team'
const shortOf = (name: string) => {
  const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean)
  const letters = words.length > 1 ? words.map((w) => w[0]).join('') : name.slice(0, 3)
  return letters.toUpperCase().padEnd(3, 'X').slice(0, 4)
}
function uniqueId(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base
  for (let i = 2; i < 100; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`
  return `${base}-${Date.now()}`
}

/** How many story teams this career has had generated for it so far (all seasons combined). */
export const generatedTeamsFor = (customTeams: Team[], sessionId: string): Team[] => customTeams.filter((t) => t.generatedFor === sessionId)

/** This career has not yet had its full ten seasons of growth. */
export const stillGrowing = (customTeams: Team[], sessionId: string): boolean =>
  generatedTeamsFor(customTeams, sessionId).length < NEW_TEAM_SEASONS * NEW_TEAMS_PER_SEASON

/**
 * One new team, if a franchise is available: from `existingTeams`' own `series` (so a franchise already playing
 * never gets a second team), skipping anyone in `signedIds` (already on a squad) or `claimedIds` (just taken by
 * another new team this same turn of the year). Deterministic from `seed`, so the same point in the same career
 * always offers the same team.
 */
export function buildNewTeam(existingTeams: Team[], signedIds: ReadonlySet<string>, claimedIds: ReadonlySet<string>, seed: number, sessionId: string): { team: Team; ids: string[] } | null {
  const usedSeries = new Set(existingTeams.map((t) => t.series.trim().toLowerCase()))
  const bySeries = new Map<string, YouthPlayer[]>()
  for (const p of YOUTH) {
    if (signedIds.has(p.id) || claimedIds.has(p.id)) continue
    const key = p.series.trim().toLowerCase()
    if (usedSeries.has(key)) continue
    const list = bySeries.get(key) ?? []
    list.push(p)
    bySeries.set(key, list)
  }
  const candidates = [...bySeries.values()].filter((ps) => ps.length >= MIN_SERIES_SIZE)
  if (candidates.length === 0) return null
  const rng = new Rng(seed)
  const picked = [...candidates[rng.int(candidates.length)]].sort((a, b) => overall(b) - overall(a)).slice(0, SQUAD_SIZE)
  const seriesName = picked[0].series
  const takenIds = new Set(existingTeams.map((t) => t.id))
  const id = uniqueId(slugify(seriesName), takenIds)
  const [primary, secondary] = PALETTE[hashStr(seriesName) % PALETTE.length]
  const captain = picked[0]
  const keeper = picked.find((p) => p.role === 'WK')
  const team: Team = {
    id, name: seriesName, short: shortOf(seriesName), series: seriesName, universe: 'anime',
    colors: { primary, secondary }, home: `${seriesName} Ground`,
    captainId: captain.id, keeperId: keeper?.id,
    players: picked.map((p) => ({ ...p })),
    isCustom: true, generatedFor: sessionId,
  }
  return { team, ids: picked.map((p) => p.id) }
}
