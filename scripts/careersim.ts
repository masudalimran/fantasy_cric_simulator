import { overall } from '../src/data/builders'
import { BUILT_IN_TEAMS, TIER } from '../src/data/teams'
import { canTake, NODE_BY_ID, NODES } from '../src/data/passiveTree'
import { generateSeason } from '../src/season/generate'
import { yearEnd, projectedBill, spendable } from '../src/season/careers'
import { playerIndex, signPlayer, openWindow } from '../src/season/market'
import { advanceCoaching } from '../src/season/coaching'
import { advanceProgrammes, programmeSlots, programmePrice, focusesFor, startProgramme } from '../src/season/develop'
import { campFor, campsAllowed, campPrice, clubOf, FACILITY_KEYS, MAX_LEVEL, buildCost, upgradeFacility, scaleOf } from '../src/season/club'
import { careerXp, levelInfo, pointsLeft, takePerk } from '../src/season/level'
import { applyShift, sessionTeam } from '../src/season/progression'
import { simThrough } from '../src/season/results'
import type { Season } from '../src/season/types'
import type { Player } from '../src/types'

/**
 * A top-5 team, managed greedily (always sign/build/train with whatever is free to spend), through many seasons on
 * Normal difficulty: does it plausibly reach a full 95+ squad, every building maxed, and about 60% of the (180-node)
 * tree by season 10-12, the target the owner gave? Usage: tsx scripts/careersim.ts [years] [seed]
 */
const YEARS = Number(process.argv[2] ?? 12)
const SEED = Number(process.argv[3] ?? 5)
const teams = BUILT_IN_TEAMS
const ME = [...teams].sort((a, b) => (TIER[b.id] ?? 0) - (TIER[a.id] ?? 0))[0].id // the strongest starting team

/** Spends everything free to spend, in a sensible order: perks, buildings, camps, programmes, then a signing or two. */
function greedySpend(s: Season, base: Map<string, Player>, history: Season[]): Season {
  let cur = s
  const level = levelInfo(careerXp([...history, cur], history.length)).level

  // perks: cheapest affordable node first, repeatedly
  for (let guard = 0; guard < 400; guard++) {
    const have = new Set(cur.market?.club?.perks ?? [])
    const left = pointsLeft(level, [...have])
    const next = NODES.filter((n) => !have.has(n.id) && canTake(n, have)).sort((a, b) => a.row - b.row)[0]
    if (!next || left < { s: 1, n: 2, k: 3 }[next.kind]) break
    const out = takePerk(cur, next.id, level)
    if (out.error) break
    cur = out.season
  }

  const bill = projectedBill(cur, base).total
  const scale = scaleOf(bill)
  // buildings: cheapest affordable upgrade first, repeatedly
  for (let guard = 0; guard < 200; guard++) {
    const club = clubOf(cur)
    const reserve = projectedBill(cur, base).total
    const cheapest = FACILITY_KEYS.map((k) => ({ k, lv: club.levels?.[k] ?? (k === 'mentor' ? 1 : 0), cost: buildCost(k, club.levels?.[k] ?? (k === 'mentor' ? 1 : 0), scale) })).filter((x) => x.lv < MAX_LEVEL).sort((a, b) => a.cost - b.cost)[0]
    if (!cheapest || spendable(cur, base) < cheapest.cost) break
    const out = upgradeFacility(cur, cheapest.k, scale, reserve)
    if (out.error) break
    cur = out.season
  }

  // camps: on the lowest-rated squad members (most room to grow), while allowed and affordable
  const myTeam = () => (cur.market?.squads[ME] ?? []).map((id) => base.get(id)).filter((p): p is Player => !!p).map((p) => ({ id: p.id, o: overall(applyShift(p, cur.shifts?.[p.id])) })).sort((a, b) => a.o - b.o)
  for (let guard = 0; guard < 40; guard++) {
    const club = clubOf(cur)
    const camps = club.year === cur.year ? club.camps ?? 0 : 0
    const target = myTeam()[0]
    if (camps >= campsAllowed(club) || !target || spendable(cur, base) < campPrice(camps, scale)) break
    const out = campFor(cur, base, target.id, 0.5, scale, projectedBill(cur, base).total)
    if (out.error) break
    cur = out.season
  }

  // specialist programmes: on the lowest-rated squad members, as many slots as allowed
  for (let guard = 0; guard < 10; guard++) {
    const club = clubOf(cur)
    const live = (club.programmes ?? []).filter((g) => g.to > cur.today)
    const target = myTeam().find((x) => !live.some((g) => g.id === x.id))
    const p0 = target ? base.get(target.id) : undefined
    if (!p0 || live.length >= programmeSlots(club) || spendable(cur, base) < programmePrice(p0, scale)) break
    const attr = focusesFor(p0)[0]
    const out = startProgramme(cur, base, target!.id, attr, scale, projectedBill(cur, base).total)
    if (out.error) break
    cur = out.season
  }

  // signings: replace the weakest player in the squad with the best affordable one in the pool, a few times a season
  if (openWindow(cur, cur.today)) {
    for (let guard = 0; guard < 6; guard++) {
      const m = cur.market!
      const mine = myTeam()
      const weakest = mine[0]
      const options = m.pool.map((id) => base.get(id)).filter((p): p is Player => !!p).map((p) => ({ p, o: overall(applyShift(p, cur.shifts?.[p.id])), price: m.asking[p.id] ?? 0 })).filter((x) => x.price <= spendable(cur, base) && x.o > (weakest?.o ?? 0) + 3).sort((a, b) => b.o - a.o)[0]
      if (!weakest || !options) break
      const out = signPlayer(cur, base, ME, options.p.id, cur.today, weakest.id, 1, projectedBill(cur, base).total)
      if (out.error) break
      cur = out.season
    }
  }
  return cur
}

let s: Season = generateSeason({ year: 2030, teams, seed: SEED, myTeamId: ME, difficulty: 'normal' })
const history: Season[] = []
console.log(`Managing ${ME} (tier ${TIER[ME]}) on Normal, from ${s.year}, seed ${SEED}`)
console.log('year | squad avg (XI) | #95+ in squad | top rating | buildings (lvl sum /51) | perk nodes taken /180 | level (points left) | purse')

for (let y = 0; y < YEARS; y++) {
  const idx = playerIndex(teams, s.market)
  s = greedySpend(s, idx, history)
  const teamMap = new Map(teams.map((t) => [t.id, sessionTeam(t, s)]))
  const last = s.fixtures.reduce((d, f) => (f.date > d ? f.date : d), '')
  s = simThrough(s, last, teamMap)
  const baseIdx = () => playerIndex(teams, s.market)
  // approximate a year of day-by-day coaching and programmes in one jump, the way the store runs it ball by ball
  s = advanceProgrammes({ ...s, today: s.fixtures[0]?.date ?? s.today }, s, baseIdx)
  s = advanceCoaching({ ...s, today: s.fixtures[0]?.date ?? s.today }, s, baseIdx)

  const squad = (s.market!.squads[ME] ?? []).map((id) => idx.get(id)).filter((p): p is Player => !!p).map((p) => overall(applyShift(p, s.shifts?.[p.id])))
  const xi = [...squad].sort((a, b) => b - a).slice(0, 11)
  const club = clubOf(s)
  const buildingLevels = FACILITY_KEYS.reduce((n, k) => n + (club.levels?.[k] ?? (k === 'mentor' ? 1 : 0)), 0)
  const perks = club.perks ?? []
  const lvl = levelInfo(careerXp([...history, s], history.length))
  console.log(`${s.year} | ${(xi.reduce((a, b) => a + b, 0) / xi.length).toFixed(1)} | ${squad.filter((o) => o >= 95).length}/${squad.length} | ${Math.max(...squad)} | ${buildingLevels}/51 | ${perks.length}/${NODES.length} | ${lvl.level} (${pointsLeft(lvl.level, perks)} left) | ${s.market!.budgets[ME] ?? 0}`)

  const base2 = playerIndex(teams, s.market)
  const out = yearEnd({ season: s, base: base2, seed: SEED + y })
  history.push(s)
  s = generateSeason({ year: s.year + 1, teams, seed: SEED + y + 1, myTeamId: ME, difficulty: 'normal', shifts: out.shifts, market: { ...out.market, pending: undefined } })
}
