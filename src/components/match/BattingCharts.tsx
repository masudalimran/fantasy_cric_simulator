import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Match } from '../../engine/match'
import { wagonShots } from '../../engine/analysis'
import type { BattingBreakdown } from './format'
import { AXIS, tip } from './Charts'
import { WagonWheelField, WagonWheelLegend } from './WagonWheel'

// A categorical set validated against this app's dark panels (node scripts/validate_palette.js, dataviz skill):
// all six clear the lightness/chroma/contrast floors and the worst adjacent pair clears the colorblind-safety gate.
// Order matters — it's part of what makes adjacent pairs pass, so slots are used in this order, not reshuffled.
const MIX_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23']

function MiniBar({ data }: { data: { label: string; value: number; color: string }[] }) {
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: -24 }}>
          <XAxis dataKey="label" stroke={AXIS} tick={{ fontSize: 11 }} />
          <YAxis stroke={AXIS} tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
          <Tooltip {...tip} cursor={{ fill: '#ffffff10' }} formatter={(v) => [v as number, 'Balls']} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            <LabelList dataKey="value" position="top" fill="#fff" fontSize={11} fontWeight={700} formatter={(v) => (Number(v) > 0 ? v : '')} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Every ball he faced, split by what it scored. */
export function ScoringMixChart({ d }: { d: BattingBreakdown }) {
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
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Scoring mix</div>
      <MiniBar data={data} />
    </div>
  )
}

/** The moments that weren't a clean shot: an edge, a ball that beat him outright, or an appeal he survived. */
export function CloseCallsChart({ d }: { d: BattingBreakdown }) {
  const data = [
    { label: 'Edges', value: d.edges, color: MIX_COLORS[0] },
    { label: 'Played & missed', value: d.beaten, color: MIX_COLORS[1] },
    { label: 'Survived appeals', value: d.survived, color: MIX_COLORS[2] },
  ]
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Close calls</div>
      {data.every((x) => x.value === 0) ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">Nothing close yet — every ball was middled or missed clean.</p>
      ) : (
        <MiniBar data={data} />
      )}
    </div>
  )
}

/** Every ball he faced, in order, coloured the same way as the scoring mix. A quick shape of the whole innings. */
export function BallByBallChart({ log, playerId }: { log: Match['innings'][number]['log']; playerId: string }) {
  const faced = log.filter((ev) => ev.strikerId === playerId && ev.extraType !== 'wide')
  const colorOf = (runs: number) => MIX_COLORS[runs === 5 ? 3 : Math.min(runs, 5)] ?? MIX_COLORS[0] // (a 5 can't happen off the bat, kept as a safe fallback)
  const data = faced.map((ev, i) => ({ ball: i + 1, value: ev.runsBat, color: colorOf(ev.runsBat) }))
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Ball by ball</div>
      {data.length === 0 ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">No balls faced yet.</p>
      ) : (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -24 }}>
              <XAxis dataKey="ball" stroke={AXIS} tick={{ fontSize: 10 }} interval={data.length > 24 ? Math.ceil(data.length / 12) - 1 : 0} />
              <YAxis stroke={AXIS} tick={{ fontSize: 11 }} allowDecimals={false} width={28} domain={[0, 6]} />
              <Tooltip {...tip} cursor={{ fill: '#ffffff10' }} formatter={(v) => [v as number, 'Runs']} labelFormatter={(l) => `Ball ${l}`} />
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

/** Where his runs went, drawn as a wagon wheel — just his own scoring shots from this innings. */
export function BattingWagonChart({ log, playerId, lefty }: { log: Match['innings'][number]['log']; playerId: string; lefty: boolean }) {
  const shots = wagonShots(log, () => lefty).filter((s) => s.batterId === playerId)
  return (
    <div className="px-1">
      <div className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-400">Wagon wheel</div>
      {shots.length === 0 ? (
        <p className="grid h-40 place-items-center text-center text-sm text-slate-500">No scoring shots yet.</p>
      ) : (
        <div className="mx-auto w-[170px]">
          <WagonWheelField shots={shots} />
          <WagonWheelLegend shots={shots} />
        </div>
      )}
    </div>
  )
}
