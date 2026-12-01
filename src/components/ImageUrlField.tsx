import { useEffect, useRef, useState } from 'react'
import { playerImage } from '../data/images'
import { useStore } from '../store/useStore'
import type { Player } from '../types'
import { Sheet } from './Sheet'

export const isUsableUrl = (u: string) => /^(https?:\/\/|data:image\/|\/)/i.test(u)

/** Paste an image URL and see the thumbnail right away. Shared by the team editor and the "add his image" fix on any team. */
export function ImageUrlField({ player, onChange }: { player: Player; onChange: (url: string | undefined) => void }) {
  const [text, setText] = useState(player.imageUrl ?? '')
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle')
  const url = text.trim()
  const latest = useRef(url)
  latest.current = url

  // Push the pasted URL up once typing settles.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = url || undefined
      if (next !== player.imageUrl) onChange(next)
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])
  // If the field closes (e.g. "Done" tapped right after pasting) before the debounce above fires,
  // flush whatever was last typed so it's never silently lost.
  useEffect(() => () => { const next = latest.current || undefined; if (next !== player.imageUrl) onChange(next) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setStatus(url && isUsableUrl(url) ? 'loading' : 'idle')
  }, [url])

  const usable = url && isUsableUrl(url)
  const shown = usable ? url : playerImage(player.id)
  return (
    <div className="flex gap-3 md:col-span-2">
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-panel-2">
        {status !== 'error' && <img key={shown} src={shown} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" onLoad={() => usable && setStatus('ok')} onError={() => usable && setStatus('error')} />}
        {(status === 'error' || (!usable && !player.imageUrl)) && status !== 'ok' && (
          <div className="absolute inset-0 grid place-items-center p-1 text-center text-[11px] text-slate-500">{status === 'error' ? 'Could not load' : 'No image'}</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Player image</div>
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste an image URL (https://…)"
            className="min-w-0 flex-1 rounded-md border border-line bg-panel-2 px-2 py-1.5 text-sm outline-none focus:border-indigo-400"
          />
          {text && <button onClick={() => setText('')} className="rounded-md border border-line px-2 text-xs text-slate-400 hover:text-white">Clear</button>}
        </div>
        <div className="mt-1.5 text-xs">
          {url && !usable && <span className="text-amber-300">The link needs to start with http:// or https://.</span>}
          {usable && status === 'loading' && <span className="text-slate-400">Loading preview…</span>}
          {usable && status === 'ok' && <span className="text-emerald-300">Looks good.</span>}
          {usable && status === 'error' && <span className="text-red-300">That link didn't load as an image. Try right-click the image, “Copy image address”, and paste that. Some sites block other pages from using their images.</span>}
          {!url && <span className="text-slate-500">Leave empty to use the default portrait or initials.</span>}
        </div>
      </div>
    </div>
  )
}

/**
 * The popup `PlayerAvatar`'s camera badge opens. Works for any team, not just your own — the store action it calls
 * (`setPlayerImage`) can only ever touch that one player's `imageUrl`, nothing else about the team.
 */
export function FixImageSheet({ teamId, player, onClose, onSaved }: { teamId: string; player: Player; onClose: () => void; onSaved?: (url: string | undefined) => void }) {
  const setPlayerImage = useStore((s) => s.setPlayerImage)
  const [copied, setCopied] = useState(false)
  const copyName = () => {
    navigator.clipboard?.writeText(player.name).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
  }
  const findImage = () => {
    window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${player.name} character`)}`, '_blank', 'noopener,noreferrer')
  }
  return (
    <Sheet label={`Add an image for ${player.name}`} onClose={onClose} size="sm">
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-lg font-bold text-white">Add an image for {player.name}</div>
          <div className="flex shrink-0 gap-1.5">
            <button
              onClick={copyName} title="Copy his name" aria-label="Copy his name"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-line text-slate-300 hover:border-slate-500 hover:text-white"
            >
              {copied ? '✅' : '📋'}
            </button>
            <button
              onClick={findImage} title="Search Google Images for him" aria-label="Search Google Images for him"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-line text-slate-300 hover:border-slate-500 hover:text-white"
            >
              🔎
            </button>
          </div>
        </div>
        <ImageUrlField player={player} onChange={(url) => { setPlayerImage(teamId, player.id, url); onSaved?.(url) }} />
        <button onClick={onClose} className="mt-4 w-full cursor-pointer rounded-lg border border-line py-2 text-sm font-semibold text-slate-300 hover:text-white">Done</button>
      </div>
    </Sheet>
  )
}
