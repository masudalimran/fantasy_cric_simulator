import { CALL_NAMES } from '../../data/callNames'
import { edgeOf } from '../../engine/edges'
import type { Match } from '../../engine/match'
import type { BallEvent, BatterLine, Innings, BowlerLine } from '../../engine/types'
import { beatenDot } from './broadcast'

/** What a player is called on a name plate: the first name (and for a name like "Monkey D. Luffy", the name after the initial). */
export const firstName = (name: string) => { const p = name.trim().split(/\s+/); return p.length > 2 && /^[A-Z]\.?$/.test(p[1]) ? p[p.length - 1] : p[0] ?? name }
/** What a player is called on a name plate and the score bar: his own call name if he has one (Goku, Mustang, Whitebeard), otherwise his first name. */
export const callName = (p: { id: string; name: string }) => CALL_NAMES[p.id] ?? firstName(p.name)
export const oversText = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`
export const strikeRate = (runs: number, balls: number) => (balls ? ((runs / balls) * 100).toFixed(1) : '-')
export const economy = (b: BowlerLine) => (b.legalBalls ? ((b.runs / b.legalBalls) * 6).toFixed(1) : '-')
export const runRate = (inn: Innings) => (inn.legalBalls ? ((inn.runs / inn.legalBalls) * 6).toFixed(2) : '0.00')

export interface BattingBreakdown {
  balls: number
  dots: number
  ones: number
  twos: number
  threes: number
  fours: number
  sixes: number
  /** Played and missed: beat the bat, but not close enough to the stumps or edge for a replay. */
  beaten: number
  /** An edge that still went for runs or a boundary (a leading edge, a thick outside edge that beat the field...). */
  edges: number
  /** An appeal against him (lbw, caught behind) that the umpire turned down. */
  survived: number
}

/** Every ball he faced this innings, broken down by what happened — everything the engine already tracks or can work out from the ball itself. */
export function battingBreakdown(log: BallEvent[], playerId: string): BattingBreakdown {
  const faced = log.filter((ev) => ev.strikerId === playerId && ev.extraType !== 'wide')
  const out: BattingBreakdown = { balls: faced.length, dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0, beaten: 0, edges: 0, survived: 0 }
  for (const ev of faced) {
    if (ev.runsBat === 0) out.dots++
    else if (ev.runsBat === 1) out.ones++
    else if (ev.runsBat === 2) out.twos++
    else if (ev.runsBat === 3) out.threes++
    else if (ev.runsBat === 4) out.fours++
    else if (ev.runsBat === 6) out.sixes++
    if (edgeOf(ev)) out.edges++
    else if (beatenDot(ev)) out.beaten++
    if (ev.appeal && !ev.appeal.out) out.survived++
  }
  return out
}

export interface BowlingBreakdown {
  balls: number
  dots: number
  ones: number
  twos: number
  threes: number
  fours: number
  sixes: number
  wides: number
  noballs: number
  /** An edge off his bowling that still went for runs or a boundary. */
  edges: number
  /** A ball that beat the bat outright (not counting one that also took the stumps). */
  beaten: number
  /** Wickets credited to him, by kind. */
  wickets: Partial<Record<import('../../engine/types').DismissalKind, number>>
}

/** Every ball he bowled this innings, broken down the same way as a batsman's — everything the engine already tracks or can work out from the ball itself. */
export function bowlingBreakdown(log: BallEvent[], bowlerId: string): BowlingBreakdown {
  const bowled = log.filter((ev) => ev.bowlerId === bowlerId)
  const counted = bowled.filter((ev) => ev.extraType !== 'wide')
  const out: BowlingBreakdown = { balls: counted.length, dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0, wides: 0, noballs: 0, edges: 0, beaten: 0, wickets: {} }
  for (const ev of bowled) {
    if (ev.extraType === 'wide') { out.wides++; continue }
    if (ev.extraType === 'noball') out.noballs++
    if (ev.runsBat === 0) out.dots++
    else if (ev.runsBat === 1) out.ones++
    else if (ev.runsBat === 2) out.twos++
    else if (ev.runsBat === 3) out.threes++
    else if (ev.runsBat === 4) out.fours++
    else if (ev.runsBat === 6) out.sixes++
    if (edgeOf(ev)) out.edges++
    else if (beatenDot(ev)) out.beaten++
    if (ev.wicket?.bowlerId === bowlerId) out.wickets[ev.wicket.kind] = (out.wickets[ev.wicket.kind] ?? 0) + 1
  }
  return out
}

export function dismissalText(m: Match, b: BatterLine, inn: Innings): string {
  const d = b.dismissal
  if (!d) return inn.done || m.isOver ? 'not out' : b.id === inn.strikerId || b.id === inn.nonStrikerId ? 'batting' : 'not out'
  const name = (id: string | null) => (id ? m.player(id).name : '')
  switch (d.kind) {
    case 'bowled': return `b ${name(d.bowlerId)}`
    case 'caught': return `c ${name(d.fielderId)} b ${name(d.bowlerId)}`
    case 'caught and bowled': return `c & b ${name(d.bowlerId)}`
    case 'lbw': return `lbw b ${name(d.bowlerId)}`
    case 'stumped': return `st ${name(d.fielderId)} b ${name(d.bowlerId)}`
    case 'run out': return `run out (${name(d.fielderId)})`
    case 'hit wicket': return `hit wicket b ${name(d.bowlerId)}`
  }
}
