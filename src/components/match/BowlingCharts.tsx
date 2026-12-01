import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Match } from '../../engine/match'
import { wagonShots } from '../../engine/analysis'
import type { BowlingBreakdown } from './format'
import { AXIS, tip } from './Charts'
import { WagonWheelField, WagonWheelLegend } from './WagonWheel'

// Same validated categorical set as BattingCharts.tsx (node scripts/validate_palette.js, dataviz skill) — kept
// in this fixed order, since the order is itself part of what makes the adjacent pairs pass.
const MIX_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23']

function MiniBar({ data, unit = 'Balls' }: { data: { label: string; value: number; color: string }[]; unit?: string }) {
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: -24 }}>
          <XAxis dataKey="label" stroke={AXIS} tick={{ fontSize: 11 }} />
          <YAxis stroke={AXIS} tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
          <Tooltip {...tip} cursor={{ fill: '#ffffff10' }} formatter={(v) => [v as number, unit]} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            <LabelList dataKey="value" position="top" fill="#fff" fontSize={11} fontWeight={700} formatter={(v) => (Number(v) > 0 ? v : '')} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Every ball he bowled, split by what it conceded. */
export function ConcededMixChart({ d }: { d: BowlingBreakdown }) {
  const data = [
    { label: 'Dots', value: d.dots, color: MIX_COLORS[0] },
    { label: '1s', value: d.ones, color: MIX_COLORS[1] },
    { label: '2s', value: d.twos, color: MIX_COLORS[2] },
    { label: '3s', value: d.threes, color: MIX_COLORS[3] },
    { label: '4s', value: d.fours, color: MIX_COLORS[4] },
    { label: '6s', value: d.sixes, color: MIX_COLORS[5] },
  ]
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Runs conceded mix</div>
      <MiniBar data={data} />
    </div>
  )
}

/** The moments that weren't a clean shot against him: an edge, a ball that beat the bat, a wide or a no-ball. */
export function BowlingCloseCallsChart({ d }: { d: BowlingBreakdown }) {
  const data = [
    { label: 'Edges', value: d.edges, color: MIX_COLORS[0] },
    { label: 'Played & missed', value: d.beaten, color: MIX_COLORS[1] },
    { label: 'Wides', value: d.wides, color: MIX_COLORS[2] },
    { label: 'No-balls', value: d.noballs, color: MIX_COLORS[3] },
  ]
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Close calls &amp; extras</div>
      {data.every((x) => x.value === 0) ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">Nothing to show yet — every ball has been on the mark.</p>
      ) : (
        <MiniBar data={data} unit="Balls" />
      )}
    </div>
  )
}

/** Every ball he bowled, in order, coloured the same way as the mix above. A quick shape of the whole spell. */
export function BowlingBallByBallChart({ log, playerId }: { log: Match['innings'][number]['log']; playerId: string }) {
  const bowled = log.filter((ev) => ev.bowlerId === playerId && ev.extraType !== 'wide')
  const colorOf = (runs: number) => MIX_COLORS[runs === 5 ? 3 : Math.min(runs, 5)] ?? MIX_COLORS[0]
  const data = bowled.map((ev, i) => ({ ball: i + 1, value: ev.total, color: ev.wicket?.bowlerId === playerId ? '#dc3c3d' : colorOf(ev.runsBat) }))
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Ball by ball <span className="font-normal text-slate-500">(red = wicket)</span></div>
      {data.length === 0 ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">No balls bowled yet.</p>
      ) : (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -24 }}>
              <XAxis dataKey="ball" stroke={AXIS} tick={{ fontSize: 10 }} interval={data.length > 24 ? Math.ceil(data.length / 12) - 1 : 0} />
              <YAxis stroke={AXIS} tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
              <Tooltip {...tip} cursor={{ fill: '#ffffff10' }} formatter={(v) => [v as number, 'Runs off the ball']} labelFormatter={(l) => `Ball ${l}`} />
              <Bar dataKey="value" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                {data.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

/**
 * Where he was hit, drawn as a wagon wheel — just the shots scored off his own bowling this innings. Each shot is
 * mirrored for its own batsman's hand (`leftOf`), exactly as the full wagon wheel page does for "everyone".
 */
export function BowlingWagonChart({ log, playerId, leftOf }: { log: Match['innings'][number]['log']; playerId: string; leftOf: (batterId: string) => boolean }) {
  const shots = wagonShots(log, leftOf).filter((s) => s.bowlerId === playerId)
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Where he was hit</div>
      {shots.length === 0 ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">No runs conceded yet.</p>
      ) : (
        <div className="mx-auto w-[170px]">
          <WagonWheelField shots={shots} />
          <WagonWheelLegend shots={shots} />
        </div>
      )}
    </div>
  )
}
