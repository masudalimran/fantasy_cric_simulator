import { describe, expect, it } from 'vitest'
import { clashesWithTimeout, findAbsorbed, findMergeTarget, foldMoment, MERGE_RULES } from './momentMerge'
import type { Moment } from './MomentOverlay'

const m = (kind: Moment['kind'], title: string, lines: string[] = []): Moment =>
  ({ key: 1, kind, title, lines, player: {} as Moment['player'], team: {} as Moment['team'], delay: 0, ms: 1000 }) as Moment

describe('momentMerge', () => {
  it('folds an addon onto its base, keeping the base scene and adding a chip and up to two lines', () => {
    const base = m('replay', 'WICKET REPLAY')
    const addon = m('hattrick', 'HAT-TRICK!', ['Three in three balls'])
    const folded = foldMoment(base, addon)
    expect(folded.kind).toBe('replay') // the scene never changes
    expect(folded.extraChip).toBe('HAT-TRICK!')
    expect(folded.extraLines).toEqual(['Three in three balls'])
  })

  it('stacks more than one fold without losing the earlier badge', () => {
    let base = m('replay', 'WICKET REPLAY')
    base = foldMoment(base, m('runout', 'RUN OUT?'))
    base = foldMoment(base, m('record', 'RECORD!', ['Best bowling of the season']))
    expect(base.extraChip).toBe('RUN OUT? · RECORD!')
    expect(base.extraLines).toEqual(['Best bowling of the season'])
  })

  it('finds a wicket replay as the merge target for every addon a dismissal can carry', () => {
    const replay = m('replay', 'WICKET REPLAY')
    const waiting = [replay]
    for (const addon of ['runout', 'review', 'challenge', 'challengewon', 'wicketfx', 'hattrick', 'haul', 'record', 'deliverycast'] as const) {
      expect(findMergeTarget(m(addon, 'x'), waiting)).toBe(0)
    }
    // a kind that is not an addon of anything finds no target
    expect(findMergeTarget(m('cheer', 'x'), waiting)).toBeNull()
  })

  it('a wicket replay absorbs every one of its addons already waiting, in one pass', () => {
    const waiting = [m('runout', 'RUN OUT?'), m('cheer', 'unrelated'), m('wicketfx', 'NELSON'), m('record', 'RECORD!')]
    const absorbed = findAbsorbed(m('replay', 'WICKET REPLAY'), waiting)
    expect(absorbed.sort()).toEqual([0, 2, 3]) // not the unrelated cheer moment
  })

  it('a close call and a notable delivery merge whichever direction they arrive in (first one queued keeps the screen)', () => {
    // misscast first, deliverycast second: deliverycast is the addon
    expect(findMergeTarget(m('deliverycast', 'YORKER'), [m('misscast', 'BEATEN!')])).toBe(0)
    // deliverycast first, misscast second: misscast is now the addon
    expect(findMergeTarget(m('misscast', 'BEATEN!'), [m('deliverycast', 'YORKER')])).toBe(0)
  })

  it('a six absorbs the milestone, the nineties relief, a no ball and a record it comes with', () => {
    const waiting = [m('milestone', 'FIFTY'), m('tension', 'NERVOUS NINETIES'), m('noball', 'NO BALL'), m('record', 'RECORD!')]
    expect(findAbsorbed(m('six', 'SIX!'), waiting).sort()).toEqual([0, 1, 2, 3])
  })

  it('a four absorbs the wide, bye or no ball it came from', () => {
    expect(findAbsorbed(m('fourcast', 'FOUR!'), [m('extracast', 'BYE')])).toEqual([0])
    expect(findAbsorbed(m('fourcast', 'FOUR!'), [m('noball', 'NO BALL')])).toEqual([0])
  })

  it('every rule only ever lists kinds that are genuinely distinct from their base', () => {
    for (const rule of MERGE_RULES) expect(rule.addons).not.toContain(rule.base)
  })

  it('a chart or cheer screen clashes with an already-claimed strategic timeout, but the timeout itself never clashes with itself', () => {
    const waiting = [m('timeout', 'STRATEGIC TIMEOUT')]
    expect(clashesWithTimeout(m('cheer', 'WAGON WHEEL'), waiting)).toBe(true)
    expect(clashesWithTimeout(m('stadium', 'STRATEGIC TIMEOUT'), waiting)).toBe(false) // the timeout's own board
    expect(clashesWithTimeout(m('stadium', 'FLY-OVER'), [])).toBe(false) // nothing to clash with
  })
})
