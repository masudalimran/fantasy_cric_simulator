import { describe, expect, it } from 'vitest'
import type { BallEvent } from '../../engine/types'
import { battingBreakdown } from './format'

const ball = (seq: number, overrides: Partial<BallEvent> = {}): BallEvent => ({
  seq, innings: 0, over: 0, ballInOver: 0, legal: true, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'bowler',
  runsBat: 0, extraType: null, extraRuns: 0, total: 0, boundary: 0, wicket: null, intent: 0, freeHit: false,
  score: { runs: 0, wickets: 0, legalBalls: 0 }, tags: [], ...overrides,
})

describe('battingBreakdown', () => {
  it('counts every ball he faced by what happened, and leaves out wides', () => {
    const log: BallEvent[] = [
      ball(1, { runsBat: 0 }),
      ball(2, { runsBat: 1 }),
      ball(3, { runsBat: 2 }),
      ball(4, { runsBat: 3 }),
      ball(5, { runsBat: 4, boundary: 4 }),
      ball(6, { runsBat: 6, boundary: 6 }),
      ball(7, { extraType: 'wide', extraRuns: 1 }), // doesn't count as a ball faced
      ball(8, { strikerId: 'someone-else', runsBat: 4, boundary: 4 }), // not his ball
    ]
    const d = battingBreakdown(log, 'p1')
    expect(d.balls).toBe(6)
    expect(d.dots).toBe(1)
    expect(d.ones).toBe(1)
    expect(d.twos).toBe(1)
    expect(d.threes).toBe(1)
    expect(d.fours).toBe(1)
    expect(d.sixes).toBe(1)
  })

  it('counts a turned-down appeal against him as a survived close shout', () => {
    const log: BallEvent[] = [ball(1, { appeal: { kind: 'lbw', out: false } }), ball(2, { appeal: { kind: 'edge', out: true } })]
    expect(battingBreakdown(log, 'p1').survived).toBe(1)
  })
})
