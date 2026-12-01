import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { BattingBreakdown } from './format'
import { AXIS, tip } from './Charts'

// A categorical set validated against this app's dark panels (node scripts/validate_palette.js, dataviz skill):
// all six clear the lightness/chroma/contrast floors and the worst adjacent pair clears the colorblind-safety gate.
// Order matters — it's part of what makes adjacent pairs pass, so slots are used in this order, not reshuffled.
const MIX_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23']

function MiniBar({ data }: { data: { label: string; value: number; color: string }[] }) {
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -24 }}>
          <XAxis dataKey="label" stroke={AXIS} tick={{ fontSize: 11 }} />
          <YAxis stroke={AXIS} tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
          <Tooltip {...tip} cursor={{ fill: '#ffffff10' }} formatter={(v) => [v as number, 'Balls']} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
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
