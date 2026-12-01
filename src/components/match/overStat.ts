import type { Player } from '../../types'
import { economy as careerEconomy, strikeRate as careerStrikeRate, type Collected } from '../../season/stats'

/** One stat to flash between overs: a short title and one line of words, with a `cat` so the same kind is not shown twice too soon. */
export interface OverStat { cat: string; title: string; sub: string }

export interface OverStatInputs {
  striker: Player; strikerRuns: number; strikerBalls: number
  nonStriker: Player; nonStrikerRuns: number; nonStrikerBalls: number
  bowler: Player; bowlerRuns: number; bowlerBalls: number
  partnershipRuns: number; partnershipBalls: number
  /** Runs still needed and legal balls left in the innings, chasing a target only (null in a first innings or a Test). */
  need: number | null
  ballsLeft: number
  /** Lifetime (or season) figures to measure today's numbers against; null when there is none yet. */
  careerStats: Collected | null
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '')
const first = (name: string) => name.trim().split(/\s+/)[0]

interface Candidate extends OverStat { score: number }

/** Every stat worth flashing this over, most eye-catching first is not guaranteed; callers sort by `score`. */
export function overStatCandidates(x: OverStatInputs): Candidate[] {
  const out: Candidate[] = []

  const srLine = (p: Player, runs: number, balls: number): Candidate | null => {
    if (balls < 6) return null
    const sr = (runs / balls) * 100
    const career = x.careerStats?.bat.get(p.id)
    const careerSr = career ? careerStrikeRate(career) : null
    const sub = careerSr != null
      ? `${fmt(sr)} today, ${sr >= careerSr ? `${fmt(sr - careerSr)} above` : `${fmt(careerSr - sr)} below`} his career rate of ${fmt(careerSr)}`
      : `Striking at ${fmt(sr)} today`
    return { cat: `sr:${p.id}`, title: `${first(p.name)}'s strike rate`, sub, score: careerSr != null ? Math.abs(sr - careerSr) : 6 }
  }
  const sr1 = srLine(x.striker, x.strikerRuns, x.strikerBalls); if (sr1) out.push(sr1)
  const sr2 = srLine(x.nonStriker, x.nonStrikerRuns, x.nonStrikerBalls); if (sr2) out.push(sr2)

  if (x.bowlerBalls >= 6) {
    const econ = (x.bowlerRuns / x.bowlerBalls) * 6
    const career = x.careerStats?.bowl.get(x.bowler.id)
    const careerEcon = career ? careerEconomy(career) : null
    const sub = careerEcon != null
      ? `${fmt(econ)} an over today, ${econ <= careerEcon ? `${fmt(careerEcon - econ)} better` : `${fmt(econ - careerEcon)} worse`} than his career economy of ${fmt(careerEcon)}`
      : `${fmt(econ)} an over today`
    out.push({ cat: `econ:${x.bowler.id}`, title: `${first(x.bowler.name)}'s economy`, sub, score: careerEcon != null ? Math.abs(econ - careerEcon) * 3 : 6 })
  }

  if (x.partnershipBalls >= 12) {
    const rate = (x.partnershipRuns / x.partnershipBalls) * 6
    out.push({ cat: 'partnership', title: 'The partnership', sub: `${x.partnershipRuns} off ${x.partnershipBalls} balls, at ${fmt(rate)} an over`, score: x.partnershipRuns >= 40 ? 10 : 5 })
  }

  if (x.need != null && x.need > 0 && x.ballsLeft > 0) {
    const req = (x.need / x.ballsLeft) * 6
    out.push({ cat: 'chase', title: 'The chase', sub: `${x.need} needed off ${x.ballsLeft} balls, ${fmt(req)} an over required`, score: req >= 10 ? 14 : 8 })
  }

  return out
}

/** The most relevant stat not shown in the last few overs (`avoid` lists their `cat`), or null when nothing is ready yet. */
export function pickOverStat(x: OverStatInputs, avoid: string[]): OverStat | null {
  const list = overStatCandidates(x).filter((c) => !avoid.includes(c.cat)).sort((a, b) => b.score - a.score)
  return list[0] ?? null
}
