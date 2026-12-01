import { useState } from 'react'
import { REVIEWS_PER_INNINGS } from '../../engine/drs'
import { ballSpeed } from '../../engine/speed'
import type { Match } from '../../engine/match'
import type { BatterLine, BowlerLine } from '../../engine/types'
import { Sheet } from '../Sheet'
import { accentOf } from '../ui'
import { TeamLogo } from '../season/Details'
import { ScoringMixChart, CloseCallsChart, BallByBallChart, BattingWagonChart } from './BattingCharts'
import { ConcededMixChart, BowlingCloseCallsChart, BowlingBallByBallChart, BowlingWagonChart } from './BowlingCharts'
import { ChartCarousel } from './ChartCarousel'
import { ClickAvatar } from './PlayerCard'
import { useInningsPick } from './InningsPicker'
import { inningsName } from './TestScoreboard'
import { battingBreakdown, bowlingBreakdown, dismissalText, economy, oversText, runRate, strikeRate } from './format'

const WICKET_LABEL: Record<string, string> = { bowled: 'Bowled', caught: 'Caught', 'caught and bowled': 'Caught & bowled', lbw: 'LBW', stumped: 'Stumped', 'hit wicket': 'Hit wicket' }

/** How a batsman's runs and balls faced broke down this innings — everything the ball-by-ball log already carries. */
function BattingDetailsSheet({ b, name, lefty, log, onClose }: { b: BatterLine; name: string; lefty: boolean; log: Match['innings'][number]['log']; onClose: () => void }) {
  const d = battingBreakdown(log, b.id)
  const row = (label: string, n: number) => (
    <tr className="border-t border-line/60"><td className="px-3 py-1.5 text-slate-300">{label}</td><td className="px-3 py-1.5 text-right font-semibold tabular-nums text-white">{n}</td></tr>
  )
  return (
    <Sheet label={`${name}'s balls faced`} onClose={onClose} size="sm">
      <div className="p-4">
        <div className="mb-1 text-lg font-bold text-white">{name}</div>
        <div className="mb-3 text-xs text-slate-400">{b.runs} off {b.balls} balls, {d.balls} faced (not counting wides)</div>
        {d.balls > 0 && (
          <ChartCarousel>
            <ScoringMixChart d={d} />
            <BattingWagonChart log={log} playerId={b.id} lefty={lefty} />
            <BallByBallChart log={log} playerId={b.id} />
            <CloseCallsChart d={d} />
          </ChartCarousel>
        )}
        <table className="w-full text-sm">
          <tbody>
            {row('Dot balls', d.dots)}
            {row('Singles (1s)', d.ones)}
            {row('Twos', d.twos)}
            {row('Threes', d.threes)}
            {row('Fours', d.fours)}
            {row('Sixes', d.sixes)}
            <tr className="border-t border-line/60"><td className="px-3 py-1.5 text-slate-300">Boundaries (4s + 6s)</td><td className="px-3 py-1.5 text-right font-semibold tabular-nums text-white">{d.fours + d.sixes}</td></tr>
            {row('Edges that beat the field', d.edges)}
            {row('Played and missed', d.beaten)}
            {row('Close shouts survived', d.survived)}
          </tbody>
        </table>
        <button onClick={onClose} className="mt-4 w-full cursor-pointer rounded-lg border border-line py-2 text-sm font-semibold text-slate-300 hover:text-white">Close</button>
      </div>
    </Sheet>
  )
}

/** How a bowler's spell broke down this innings, the same way as a batsman's. */
function BowlingDetailsSheet({ b, name, leftOf, log, onClose }: { b: BowlerLine; name: string; leftOf: (id: string) => boolean; log: Match['innings'][number]['log']; onClose: () => void }) {
  const d = bowlingBreakdown(log, b.id)
  const row = (label: string, n: number, key?: string) => (
    <tr key={key ?? label} className="border-t border-line/60"><td className="px-3 py-1.5 text-slate-300">{label}</td><td className="px-3 py-1.5 text-right font-semibold tabular-nums text-white">{n}</td></tr>
  )
  const wicketRows = Object.entries(d.wickets)
  return (
    <Sheet label={`${name}'s spell`} onClose={onClose} size="sm">
      <div className="p-4">
        <div className="mb-1 text-lg font-bold text-white">{name}</div>
        <div className="mb-3 text-xs text-slate-400">{oversText(b.legalBalls)} overs, {b.runs} runs, {b.wickets} wicket{b.wickets === 1 ? '' : 's'} · economy {economy(b)}</div>
        {d.balls > 0 && (
          <ChartCarousel>
            <ConcededMixChart d={d} />
            <BowlingWagonChart log={log} playerId={b.id} leftOf={leftOf} />
            <BowlingBallByBallChart log={log} playerId={b.id} />
            <BowlingCloseCallsChart d={d} />
          </ChartCarousel>
        )}
        <table className="w-full text-sm">
          <tbody>
            {row('Dot balls', d.dots)}
            {row('Singles (1s) conceded', d.ones)}
            {row('Twos conceded', d.twos)}
            {row('Threes conceded', d.threes)}
            {row('Fours conceded', d.fours)}
            {row('Sixes conceded', d.sixes)}
            <tr className="border-t border-line/60"><td className="px-3 py-1.5 text-slate-300">Boundaries conceded (4s + 6s)</td><td className="px-3 py-1.5 text-right font-semibold tabular-nums text-white">{d.fours + d.sixes}</td></tr>
            {row('Wides', d.wides)}
            {row('No-balls', d.noballs)}
            {row('Edges that beat the field', d.edges)}
            {row('Played and missed', d.beaten)}
            {wicketRows.map(([kind, n]) => row(WICKET_LABEL[kind] ?? kind, n ?? 0, kind))}
          </tbody>
        </table>
        <button onClick={onClose} className="mt-4 w-full cursor-pointer rounded-lg border border-line py-2 text-sm font-semibold text-slate-300 hover:text-white">Close</button>
      </div>
    </Sheet>
  )
}

export function Scorecard({ match }: { match: Match }) {
  // Opens on the innings in play, and moves on to the next one by itself until you choose otherwise
  const [idx, setTab] = useInningsPick(match)
  const inn = match.innings[idx]
  const bat = match.battingSide(inn)
  const bowl = match.bowlingSide(inn)
  const extras = inn.extras.wides + inn.extras.noballs + inn.extras.byes + inn.extras.legByes
  // While the innings is live, mark who is at the crease and who is bowling
  const live = idx === match.innings.length - 1 && !match.isOver && !inn.done
  const yetToBat = bat.xi.filter((p) => !inn.batters.some((b) => b.id === p.id))
  const th = 'px-2 py-1.5 text-right font-medium'
  const thSecondary = `${th} hidden sm:table-cell`
  const [details, setDetails] = useState<BatterLine | null>(null)
  const [bowlDetails, setBowlDetails] = useState<BowlerLine | null>(null)
  const leftOf = (id: string) => match.player(id).hand === 'L'

  return (
    <div>
      {/* Which innings you're reading: a header for the score, and a switcher once there are two */}
      <div className="mb-4 overflow-hidden rounded-xl border border-line" style={{ background: `linear-gradient(100deg, ${bat.team.colors.primary}66, transparent 70%)` }}>
        <div className={`flex items-center gap-3 p-3 ${live ? 'max-md:hidden' : ''}`}>
          <TeamLogo team={bat.team} size={46} />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
              {inningsName(inn)}{live && <span className="ml-2 rounded bg-red-500 px-1.5 py-px text-[10px] font-extrabold tracking-wider text-white">LIVE</span>}
            </div>
            <div className="truncate text-sm font-bold leading-tight text-white md:text-base">{bat.team.name}</div>
            <div className="truncate text-[11px] text-slate-400 md:text-xs">{bat.team.series}</div>
          </div>
          <div className="ml-auto shrink-0 text-right">
            <div className="font-display text-2xl leading-none md:text-4xl" style={{ color: accentOf(bat.team) }}>{inn.runs}<span className="text-slate-500">/</span>{inn.wickets}</div>
            <div className="mt-0.5 text-[11px] text-slate-300 md:text-xs">{oversText(inn.legalBalls)} ov · RR {runRate(inn)}</div>
          </div>
        </div>
        {match.innings.length > 1 && (
          <div className="grid border-t border-line bg-black/20" style={{ gridTemplateColumns: `repeat(, minmax(0, 1fr))` }} role="tablist" aria-label="Innings">
            {match.innings.map((i, n) => {
              const on = n === idx
              const t = match.battingSide(i).team
              return (
                <button
                  key={n} role="tab" aria-selected={on} onClick={() => setTab(n)}
                  className={`flex min-w-0 flex-col items-start px-3 py-2 text-left transition ${on ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                  style={{ boxShadow: on ? `inset 0 -3px 0 ${accentOf(t)}` : undefined }}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">{inningsName(i)}</span>
                  <span className="flex w-full items-baseline justify-between gap-2 text-xs font-semibold">
                    <span className="truncate">{t.name}</span>
                    <span className="shrink-0 tabular-nums">{i.runs}/{i.wickets}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-slate-500">
            <tr><th className="px-2 py-1.5 text-left font-medium" style={{ color: accentOf(bat.team) }}>{bat.team.name} batting</th><th className={th}>R</th><th className={th}>B</th><th className={th}>4s</th><th className={th}>6s</th><th className={th}>SR</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {inn.batters.map((b) => {
              const onStrike = live && b.id === inn.strikerId
              const nonStrike = live && b.id === inn.nonStrikerId
              return (
              <tr key={b.id} className={`border-t border-line/60 ${onStrike ? 'bg-amber-400/15' : nonStrike ? 'bg-slate-300/10' : ''}`} style={onStrike ? { boxShadow: 'inset 3px 0 0 #fbbf24' } : nonStrike ? { boxShadow: 'inset 3px 0 0 #94a3b8' } : undefined}>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-2.5">
                    <ClickAvatar player={match.player(b.id)} team={bat.team} size={32} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium leading-tight text-white">
                        {match.player(b.id).name}
                        {onStrike && <span className="rounded bg-amber-400 px-1.5 py-px text-[10px] font-extrabold tracking-wider text-black">ON STRIKE</span>}
                        {nonStrike && <span className="rounded bg-slate-300 px-1.5 py-px text-[10px] font-extrabold tracking-wider text-black">NON-STRIKER</span>}
                      </div>
                      <div className="text-[11px] leading-tight text-slate-500">{onStrike || nonStrike ? 'Batting' : dismissalText(match, b, inn)}</div>
                    </div>
                  </div>
                </td>
                <td className="px-2 text-right font-semibold tabular-nums text-white">{b.runs}</td>
                <td className="px-2 text-right tabular-nums text-slate-300">{b.balls}</td>
                <td className="px-2 text-right tabular-nums text-slate-300">{b.fours}</td>
                <td className="px-2 text-right tabular-nums text-slate-300">{b.sixes}</td>
                <td className="px-2 text-right tabular-nums text-slate-400">{strikeRate(b.runs, b.balls)}</td>
                <td className="px-1 text-right">
                  <button
                    onClick={() => setDetails(b)} title="How his runs broke down" aria-label="How his runs broke down"
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-sm text-slate-500 hover:bg-white/10 hover:text-white"
                  >
                    📊
                  </button>
                </td>
              </tr>
              )
            })}
            <tr className="border-t border-line/60 text-slate-300">
              <td className="px-2 py-1.5">Extras <span className="text-[11px] text-slate-500">(w {inn.extras.wides}, nb {inn.extras.noballs}, b {inn.extras.byes}, lb {inn.extras.legByes})</span></td>
              <td className="px-2 text-right tabular-nums" colSpan={6}>{extras}</td>
            </tr>
            <tr className="border-t border-line text-white">
              <td className="px-2 py-1.5 font-semibold">Total <span className="text-[11px] font-normal text-slate-500">({oversText(inn.legalBalls)} ov, RR {runRate(inn)})</span></td>
              <td className="px-2 text-right font-semibold tabular-nums" colSpan={6}>{inn.runs}/{inn.wickets}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {inn.reviews && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Challenges left
          {([[bat.team.short, inn.reviews.bat], [bowl.team.short, inn.reviews.bowl]] as const).map(([name, n]) => (
            <span key={name} className="inline-flex items-center gap-1.5 normal-case text-slate-300"><span className="font-bold">{name}</span>
              <span className="flex gap-0.5">{Array.from({ length: Math.min(REVIEWS_PER_INNINGS[match.format], 6) }, (_, k) => <span key={k} className={`h-2 w-2 rounded-full ${k < n ? 'bg-amber-300' : 'bg-white/15'}`} />)}</span>
              <span className="tabular-nums text-slate-400">{n}/{REVIEWS_PER_INNINGS[match.format]}</span>
            </span>
          ))}
        </div>
      )}
      {yetToBat.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Yet to bat</div>
          <div className="flex flex-wrap gap-1.5">
            {yetToBat.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-white/5 py-0.5 pl-0.5 pr-2.5 text-xs text-slate-300">
                <ClickAvatar player={p} team={bat.team} size={22} />{p.name}
              </span>
            ))}
          </div>
        </div>
      )}
      {inn.fow.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Fall of wickets: {inn.fow.map((f) => `${f.runs}-${f.wickets} (${match.player(f.playerId).name}, ${oversText(f.balls)})`).join(', ')}
        </p>
      )}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-slate-500">
            <tr><th className="px-2 py-1.5 text-left font-medium" style={{ color: accentOf(bowl.team) }}>{bowl.team.name} bowling</th><th className={th}>O</th><th className={thSecondary}>M</th><th className={th}>R</th><th className={th}>W</th><th className={thSecondary}>Econ</th><th className={thSecondary}>Top km/h</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {[...inn.bowlers.values()].map((b) => {
              const bowling = live && b.id === inn.bowlerId
              return (
              <tr key={b.id} className={`border-t border-line/60 ${bowling ? 'bg-red-500/15' : ''}`} style={bowling ? { boxShadow: 'inset 3px 0 0 #f87171' } : undefined}>
                <td className="px-2 py-1.5 font-medium text-white">
                  <span className="flex items-center gap-2.5">
                    <ClickAvatar player={match.player(b.id)} team={bowl.team} size={32} />
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-tight">{match.player(b.id).name}{bowling && <span className="rounded bg-red-500 px-1.5 py-px text-[10px] font-extrabold tracking-wider text-white">BOWLING</span>}</span>
                  </span>
                </td>
                <td className="px-2 text-right tabular-nums text-slate-300">{oversText(b.legalBalls)}</td>
                <td className="hidden px-2 text-right tabular-nums text-slate-300 sm:table-cell">{b.maidens}</td>
                <td className="px-2 text-right tabular-nums text-slate-300">{b.runs}</td>
                <td className="px-2 text-right font-semibold tabular-nums text-white">{b.wickets}</td>
                <td className="hidden px-2 text-right tabular-nums text-slate-400 sm:table-cell">{economy(b)}</td>
                <td className="hidden px-2 text-right tabular-nums text-sky-300 sm:table-cell">{inn.log.some((e) => e.bowlerId === b.id) ? Math.max(...inn.log.filter((e) => e.bowlerId === b.id).map((e) => ballSpeed(e, match.player(b.id)))) : '-'}</td>
                <td className="px-1 text-right">
                  <button
                    onClick={() => setBowlDetails(b)} title="How his spell broke down" aria-label="How his spell broke down"
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-sm text-slate-500 hover:bg-white/10 hover:text-white"
                  >
                    📊
                  </button>
                </td>
              </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {details && <BattingDetailsSheet key={details.id} b={details} name={match.player(details.id).name} lefty={match.player(details.id).hand === 'L'} log={inn.log} onClose={() => setDetails(null)} />}
      {bowlDetails && <BowlingDetailsSheet key={bowlDetails.id} b={bowlDetails} name={match.player(bowlDetails.id).name} leftOf={leftOf} log={inn.log} onClose={() => setBowlDetails(null)} />}
    </div>
  )
}
