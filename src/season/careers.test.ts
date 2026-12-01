import { describe, expect, it } from 'vitest'
import { overall } from '../data/builders'
import { BUILT_IN_TEAMS } from '../data/teams'
import { boardBailout, contractsPending, extendVeteran, generateYouth, letGo, projectedBill, retireVeteran, retireYearOf, spendable, yearEnd } from './careers'
import { generateSeason } from './generate'
import { playerIndex, SQUAD_FLOOR } from './market'
import { applyShift } from './progression'
import { recordResult, simulateFixture } from './results'
import type { Season } from './types'

const teams = BUILT_IN_TEAMS
const start = (): Season => generateSeason({ year: 2030, teams, seed: 77, myTeamId: 'bleach', difficulty: 'normal' })

/** Plays every fixture this season (coins now come from matches, not from the turn of the year alone — every real yearEnd is reached this way). */
function playSeason(s: Season): Season {
  const teamMap = new Map(teams.map((t) => [t.id, t]))
  let cur = s
  for (const f of cur.fixtures) { if (!cur.results[f.id] && f.homeId && f.awayId) cur = recordResult(cur, simulateFixture(cur, f, teamMap), teamMap) }
  return cur
}

/** One turn of the year, the way the review page does it: the season is played out first, the same as real play. */
function turn(s: Season, seed: number): Season {
  const played = playSeason(s)
  const base = playerIndex(teams, played.market)
  const out = yearEnd({ season: played, base, seed })
  return generateSeason({ year: played.year + 1, teams, seed, myTeamId: played.myTeamId, difficulty: played.difficulty, shifts: out.shifts, market: out.market })
}

describe('careers, fees and the yearly budget', () => {
  it('every starter has a career of seven to ten seasons', () => {
    const m = start().market!
    const ids = Object.values(m.squads).flat()
    const years = ids.map((id) => retireYearOf({ ...m, originYear: 2030 }, id, 2030) - 2030)
    expect(Math.min(...years)).toBe(7)
    expect(Math.max(...years)).toBe(10)
  })

  it('academy youth are raw but have a ceiling, and are different each year', () => {
    const a = generateYouth(2031, 30, 5)
    expect(a).toHaveLength(30)
    const arrive = a.map((p) => overall(p)).sort((x, y) => x - y)
    expect(arrive[15]).toBeLessThan(65)
    expect(arrive[29]).toBeGreaterThan(68)
    expect(a.every((p) => p.potential > overall(p))).toBe(true)
    expect(generateYouth(2032, 30, 5)[0].id).not.toBe(a[0].id)
  })

  it('income and fees move the purse, and nobody on a computer team ends up in debt', () => {
    let s = start()
    for (let y = 0; y < 3; y++) s = turn(s, 100 + y)
    for (const [id, b] of Object.entries(s.market!.budgets)) if (id !== 'bleach') expect(b).toBeGreaterThanOrEqual(0)
    expect(s.market!.report).toBeDefined()
  })

  it('the whole starter roster has retired and been replaced by youth within twelve seasons, and squads stay playable', () => {
    let s = start()
    const starters = new Set(Object.values(s.market!.squads).flat())
    for (let y = 0; y < 12; y++) {
      s = turn(s, 300 + y)
      // you decide about your own retiring veterans every year: let them all go
      for (const o of [...(s.market!.pending ?? [])]) s = retireVeteran(s, playerIndex(teams, s.market), o.playerId)
      if ((s.market!.budgets.bleach ?? 0) < 0) s = boardBailout(s)
      for (const [t, ids] of Object.entries(s.market!.squads)) expect(ids.length, `${t} in year ${s.year}`).toBeGreaterThanOrEqual(SQUAD_FLOOR - 3)
    }
    const left = Object.values(s.market!.squads).flat().filter((id) => starters.has(id))
    expect(left.length).toBeLessThan(5)
  })

  it('a young academy player grows into a regular within about four years', () => {
    let s = start()
    for (let y = 0; y < 2; y++) s = turn(s, 500 + y)
    const base = playerIndex(teams, s.market)
    const grads = Object.values(s.market!.squads).flat().filter((id) => id.startsWith('gy-'))
    expect(grads.length).toBeGreaterThan(0)
    const rated = grads.map((id) => overall(applyShift(base.get(id)!, s.shifts?.[id])))
    rated.sort((x, y) => y - x)
    expect(rated[0]).toBeGreaterThan(78)
    expect(rated[Math.floor(rated.length / 2)]).toBeGreaterThan(62)
  })

  it('keeping a veteran costs the raise and a later year costs more; letting go refunds a fee', () => {
    let s = start()
    let guard = 0
    while (!(s.market!.pending?.length) && guard++ < 11) s = turn(s, 700 + guard)
    expect(contractsPending(s)).toBe(true)
    const offer = s.market!.pending![0]
    s = { ...s, market: { ...s.market!, budgets: { ...s.market!.budgets, bleach: 500 } } }
    const out = extendVeteran(s, offer.playerId)
    expect(out.error).toBeUndefined()
    expect(out.season.market!.budgets.bleach).toBe(500 - offer.fee)
    expect(out.season.market!.fees![offer.playerId]).toBe(offer.fee)
    expect(out.season.market!.squads.bleach).toContain(offer.playerId)
    const base = playerIndex(teams, s.market)
    const id = s.market!.squads.bleach[3]
    const cut = letGo(s, base, id)
    expect(cut.season.market!.squads.bleach).not.toContain(id)
    expect(cut.season.market!.budgets.bleach).toBeGreaterThan(500)
  })

  it('shows the wages for next year for a career that has no fees saved yet (an older save), and what is free to spend', () => {
    const s = start()
    const base = playerIndex(teams, s.market)
    expect(s.market!.fees).toBeUndefined()
    const out = projectedBill(s, base)
    expect(out.rows).toHaveLength(s.market!.squads.bleach.length)
    expect(out.total).toBeGreaterThan(30)
    expect(spendable(s, base)).toBe(Math.max(0, (s.market!.budgets.bleach ?? 0) - out.total))
  })

  it('a team earns from its matches even on a poor season, nobody is force-released by the turn of the year, and a bailout catches any shortfall', () => {
    let s = start()
    for (let y = 0; y < 10; y++) {
      s = playSeason(s)
      const out = yearEnd({ season: s, base: playerIndex(teams, s.market), seed: 40 + y })
      expect(out.mine?.released).toEqual([]) // the turn of the year never force-releases your own players
      // the board bails out any shortfall, the same way the game does, before the next season starts
      const budgets = { ...out.market.budgets, ...((out.market.budgets.bleach ?? 0) < 0 ? { bleach: 0 } : {}) }
      for (const [id, b] of Object.entries(budgets)) expect(b, id + ' in ' + (s.year + 1)).toBeGreaterThanOrEqual(0)
      s = generateSeason({ year: s.year + 1, teams, seed: 40 + y, myTeamId: s.myTeamId, difficulty: s.difficulty, shifts: out.shifts, market: { ...out.market, budgets, pending: undefined } })
    }
  })

  it('your books of the year are kept: every wage, and what the cap cut', () => {
    const s = playSeason(start())
    const out = yearEnd({ season: s, base: playerIndex(teams, s.market), seed: 5 })
    const r = out.mine!
    expect(r.wages!.length).toBeGreaterThan(10)
    expect(r.wages!.reduce((a, [, fee]) => a + fee, 0)).toBe(r.bill)
    const upkeepTotal = (r.upkeep ?? []).reduce((n, [, v]) => n + v, 0)
    expect(r.uncapped).toBe(r.before - r.bill - upkeepTotal)
    expect(r.after).toBeLessThanOrEqual(r.uncapped!)
    expect(out.market.report).toEqual(r)
  })
})