import { describe, expect, it } from 'vitest'
import { BUILT_IN_TEAMS } from '../data/teams'
import { YOUTH } from '../data/youthPool'
import { generateSeason } from './generate'
import { initMarket } from './market'
import { buildNewTeam, generatedTeamsFor, NEW_TEAM_SEASONS, NEW_TEAMS_PER_SEASON, stillGrowing } from './newTeams'
import type { Team } from '../types'
import type { MarketState } from './types'

describe('new teams grown for a career', () => {
  it('builds a real team from one franchise, nobody else already has, with a captain and a unique id', () => {
    const built = buildNewTeam(BUILT_IN_TEAMS, new Set(), new Set(), 1, 'session-1')
    expect(built).not.toBeNull()
    const { team, ids } = built!
    expect(team.generatedFor).toBe('session-1')
    expect(team.isCustom).toBe(true)
    expect(team.players.length).toBeGreaterThanOrEqual(11)
    expect(team.players.every((p) => (p as unknown as { series: string }).series === team.series)).toBe(true) // one coherent franchise
    expect(team.players.some((p) => p.id === team.captainId)).toBe(true)
    expect(BUILT_IN_TEAMS.some((t) => t.id === team.id)).toBe(false) // no id clash with an existing team
    expect(new Set(ids).size).toBe(ids.length) // nobody picked twice
    // the franchise it picked is not one any built-in team already plays as
    expect(BUILT_IN_TEAMS.some((t) => t.series.trim().toLowerCase() === team.series.trim().toLowerCase())).toBe(false)
  })

  it('never offers a franchise already taken, or a player already signed or just claimed', () => {
    const first = buildNewTeam(BUILT_IN_TEAMS, new Set(), new Set(), 1, 'session-1')!
    // the same franchise is not offered a second time once a team already has that series
    const second = buildNewTeam([...BUILT_IN_TEAMS, first.team], new Set(), new Set(), 1, 'session-1')
    expect(second?.team.series.toLowerCase()).not.toBe(first.team.series.toLowerCase())
    // a player already on a squad, or just claimed by a team-mate built this same turn, is never picked again
    const everyone = new Set(YOUTH.map((p) => p.id))
    const thirdBuild = buildNewTeam(BUILT_IN_TEAMS, everyone, new Set(), 1, 'session-1')
    expect(thirdBuild).toBeNull() // nobody left unsigned at all
  })

  it('stops once this career has had its ten seasons of growth, and counts only this career’s own teams', () => {
    const made = (session: string, n: number): Team[] => Array.from({ length: n }, (_, i) => ({ id: `t${session}-${i}`, name: 'x', short: 'X', series: `s${i}`, universe: 'anime', colors: { primary: '#000', secondary: '#111' }, home: 'x', captainId: 'x', players: [], isCustom: true, generatedFor: session }))
    expect(stillGrowing([], 'a')).toBe(true)
    expect(generatedTeamsFor(made('a', 5), 'a')).toHaveLength(5)
    expect(generatedTeamsFor([...made('a', 5), ...made('b', 3)], 'a')).toHaveLength(5) // another career's teams don't count
    expect(stillGrowing(made('a', NEW_TEAM_SEASONS * NEW_TEAMS_PER_SEASON - 1), 'a')).toBe(true)
    expect(stillGrowing(made('a', NEW_TEAM_SEASONS * NEW_TEAMS_PER_SEASON), 'a')).toBe(false)
  })

  it('a real multi-season run grows the league without breaking fixture generation', () => {
    let teams: Team[] = BUILT_IN_TEAMS
    let market: MarketState = initMarket(teams, 9)
    let year = 2030
    for (let season = 0; season < 5; season++) {
      const signedIds = new Set(Object.values(market.squads).flat())
      const claimedIds = new Set<string>()
      for (let i = 0; i < NEW_TEAMS_PER_SEASON; i++) {
        const built = buildNewTeam(teams, signedIds, claimedIds, season * 10 + i + 1, 'session-x')
        if (!built) break
        teams = [...teams, built.team]
        market = {
          ...market,
          squads: { ...market.squads, [built.team.id]: built.ids },
          pool: market.pool.filter((id) => !built.ids.includes(id)),
          reserve: market.reserve.filter((id) => !built.ids.includes(id)),
        }
        for (const id of built.ids) claimedIds.add(id)
      }
      const s = generateSeason({ year, teams, seed: season + 1, market })
      expect(s.teamIds.length).toBe(teams.length)
      expect(s.fixtures.length).toBeGreaterThan(0)
      year++
    }
    expect(teams.length).toBeGreaterThan(BUILT_IN_TEAMS.length) // the league really did grow
  })
})
