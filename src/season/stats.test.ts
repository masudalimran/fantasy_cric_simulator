import { describe, expect, it } from 'vitest'
import { BUILT_IN_TEAMS } from '../data/teams'
import { generateSeason } from './generate'
import { nextMatchDate, simDay } from './results'
import { average, collect, collectAll, mostValuable, seasonRecords, strikeRate, teamRecords, topBatsmen, topBowlers } from './stats'
import type { Season } from './types'

const teams = new Map(BUILT_IN_TEAMS.map((t) => [t.id, t]))
function playAll(season: Season): Season {
  let s = season
  for (let g = 0; g < 500; g++) {
    const next = nextMatchDate(s)
    if (!next) return s
    s = simDay(s, next, teams)
  }
  throw new Error('did not finish')
}
const done = playAll(generateSeason({ year: 2027, teams: BUILT_IN_TEAMS, seed: 11 }))

describe('season stats', () => {
  const all = collect(done)

  it('stores player ids once and refers to them by position', () => {
    expect(new Set(done.roster).size).toBe(done.roster.length)
    expect(done.roster.length).toBeLessThanOrEqual(BUILT_IN_TEAMS.length * 11)
    for (const res of Object.values(done.results)) for (const l of [...res.bat, ...res.bowl]) expect(done.roster[l[0]]).toBeDefined()
  })

  it('adds up against the team scores', () => {
    for (const res of Object.values(done.results)) {
      const batRuns = res.bat.reduce((s, l) => s + l[1], 0)
      const teamRuns = Object.values(res.scores).reduce((s, x) => s + x.runs, 0)
      expect(batRuns).toBeLessThanOrEqual(teamRuns)
      expect(batRuns).toBeGreaterThan(teamRuns * 0.8) // extras are a small slice
      const wickets = Object.values(res.scores).reduce((s, x) => s + x.wickets, 0)
      const bowlerWickets = res.bowl.reduce((s, l) => s + l[3], 0)
      expect(bowlerWickets).toBeLessThanOrEqual(wickets)
    }
  })

  it('ranks leaders and computes averages sensibly', () => {
    const top = topBatsmen(all, 5)
    expect(top).toHaveLength(5)
    for (let i = 1; i < top.length; i++) expect(top[i - 1].runs).toBeGreaterThanOrEqual(top[i].runs)
    expect(top[0].runs).toBeGreaterThan(300)
    for (const b of top) {
      expect(strikeRate(b)).toBeGreaterThan(40)
      const avg = average(b)
      if (avg !== null) expect(avg).toBeLessThanOrEqual(b.runs)
    }
    const bowlers = topBowlers(all, 5)
    expect(bowlers[0].wickets).toBeGreaterThan(15)
    expect(mostValuable(all, 3)[0].points).toBeGreaterThan(0)
  })

  it('awards one player of the match per match', () => {
    const total = [...all.potm.values()].reduce((s, n) => s + n, 0)
    expect(total).toBe(Object.keys(done.results).length)
  })

  it('narrows to a single tournament or format', () => {
    const comp = done.competitions.find((c) => c.kind === 'league')!
    const scoped = collect(done, { competitionId: comp.id })
    expect(scoped.matches).toBe(done.fixtures.filter((f) => f.competitionId === comp.id).length)
    const t20 = collect(done, { format: 't20' })
    expect(t20.matches).toBeLessThan(all.matches)
    expect(t20.matches).toBe(done.fixtures.filter((f) => f.format === 't20').length)
  })

  it('tracks each batsman\'s longest six and the longest six of the season', () => {
    const c = collect(done)
    const longest = Math.max(0, ...[...c.bat.values()].map((b) => b.longSix))
    expect(longest).toBeGreaterThanOrEqual(60)
    expect(longest).toBeLessThanOrEqual(200)
    const rec = seasonRecords(done).find((r) => r.label === 'Longest six')
    expect(rec?.value).toBe(`${longest} m`)
    // a batsman with sixes has a longest six on record
    for (const b of c.bat.values()) if (b.sixes === 0) expect(b.longSix).toBe(0)
  })

  it('tracks each bowler\'s top speed and the fastest ball of the season', () => {
    const c = collect(done)
    const tops = [...c.bowl.values()].map((b) => b.topKmh)
    expect(Math.max(...tops)).toBeGreaterThan(120)
    expect(Math.max(...tops)).toBeLessThanOrEqual(210) // a dragon ball can be anywhere up to 210 km/h
    for (const b of c.bowl.values()) expect(b.topKmh).toBeGreaterThan(55)
    const rec = seasonRecords(done).find((r) => r.label === 'Fastest ball')
    expect(rec?.value).toBe(`${Math.max(...tops)} km/h`)
    expect(rec?.playerId).toBeDefined()
  })

  it('reports team records and season records', () => {
    const rows = teamRecords(done)
    expect(rows).toHaveLength(20)
    for (const r of rows) expect(r.won + r.lost + r.tied).toBe(r.played)
    for (const r of rows) expect(r.points).toBe(r.won * 2 + r.tied)
    // standings order: points first, then net run rate for teams level on points
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].points > rows[i].points || (rows[i - 1].points === rows[i].points && rows[i - 1].nrr >= rows[i].nrr)).toBe(true)
    expect(rows.reduce((s, r) => s + r.titles, 0)).toBe(done.competitions.filter((c) => c.kind !== 'series').length)
    const labels = seasonRecords(done).map((r) => r.label)
    for (const want of ['Highest team total', 'Highest individual score', 'Best bowling figures']) expect(labels).toContain(want)
  })
})

describe('most sixes record', () => {
  it('names the match and the player who hit the most of them', () => {
    const teams = new Map(BUILT_IN_TEAMS.map((t) => [t.id, t]))
    let s = generateSeason({ year: 2027, teams: BUILT_IN_TEAMS, seed: 5 })
    for (let g = 0; g < 400; g++) { const d = nextMatchDate(s); if (!d || g > 40) break; s = simDay(s, d, teams) }
    const rec = seasonRecords(s).find((r) => r.label === 'Most sixes in a match')!
    expect(rec).toBeTruthy()
    expect(s.fixtures.some((f) => f.id === rec.fixtureId)).toBe(true)
    expect(rec.playerId).toBeTruthy()
    expect(rec.playerNote).toMatch(/hit \d+ of them/)
  })
})

describe('matches played versus batting and bowling appearances', () => {
  it('counts every match in the XI as a match, and batting and bowling appearances separately', () => {
    const teams = new Map(BUILT_IN_TEAMS.map((t) => [t.id, t]))
    let s = generateSeason({ year: 2027, teams: BUILT_IN_TEAMS, seed: 7, myTeamId: BUILT_IN_TEAMS[0].id })
    for (let g = 0; g < 400; g++) { const d = nextMatchDate(s); if (!d || Object.keys(s.results).length >= 60) break; s = simDay(s, d, teams) }
    const c = collect(s)
    expect(Object.values(s.results).every((r) => (r.played ?? []).length === 22)).toBe(true) // both XIs are recorded
    let someoneDidNeither = false
    for (const [id, played] of c.played) {
      const bat = c.bat.get(id), bowl = c.bowl.get(id)
      expect(played).toBeGreaterThanOrEqual(Math.max(bat?.batApps ?? 0, bowl?.bowlApps ?? 0))
      if (bat) { expect(bat.matches).toBe(played); expect(bat.batApps).toBeLessThanOrEqual(bat.innings) } // (a Test match gives a batsman up to two innings)
      if (bowl) expect(bowl.matches).toBe(played)
      if (!bat && !bowl) someoneDidNeither = true
    }
    // a keeper or specialist who neither batted nor bowled in a match still has the match counted
    expect([...c.played.entries()].some(([id, n]) => n > (c.bat.get(id)?.batApps ?? 0) && n > (c.bowl.get(id)?.bowlApps ?? 0)) || someoneDidNeither).toBe(true)
  })
})

describe('lifetime stats', () => {
  const second = playAll(generateSeason({ year: 2028, teams: BUILT_IN_TEAMS, seed: 12 }))
  it('add up every season, player by player', () => {
    const a = collect(done), b = collect(second), both = collectAll([done, second])
    expect(both.matches).toBe(a.matches + b.matches)
    const id = [...a.bat.keys()].find((x) => b.bat.has(x)) as string
    expect(both.bat.get(id)?.runs).toBe((a.bat.get(id)?.runs ?? 0) + (b.bat.get(id)?.runs ?? 0))
    expect(both.bat.get(id)?.high).toBe(Math.max(a.bat.get(id)?.high ?? 0, b.bat.get(id)?.high ?? 0))
    const bw = [...a.bowl.keys()].find((x) => b.bowl.has(x)) as string
    expect(both.bowl.get(bw)?.wickets).toBe((a.bowl.get(bw)?.wickets ?? 0) + (b.bowl.get(bw)?.wickets ?? 0))
    expect(collectAll([done]).matches).toBe(a.matches)
  })
})
