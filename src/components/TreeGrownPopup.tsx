import { AnimatePresence } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Sheet } from './Sheet'
import { paths } from '../routes'
import { selectSession, useStore } from '../store/useStore'

/**
 * The passive tree grew and the shape of its node ids changed, so a career that had already taken perks gets them
 * reset for free (see `CareerLayout.tsx`'s tree-version effect). This tells the owner why, once per career, right
 * when that reset actually happens — not for a brand-new career, and not again once it has been shown.
 */
const KEY = 'fcs.treeResetPending'
const readPending = (): Record<string, true> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, true> } catch { return {} } }
/** Called from the tree-version migration, only when a career's own taken perks were actually cleared. */
export function markTreeReset(sessionId: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readPending(), [sessionId]: true })) } catch { /* just not remembered */ }
}
const clearPending = (sessionId: string) => {
  try { const next = readPending(); delete next[sessionId]; localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* just not remembered */ }
}

export function TreeGrownPopup() {
  const session = useStore(selectSession)
  const navigate = useNavigate()
  const [show, setShow] = useState(false)
  const sid = session?.id
  useEffect(() => { if (sid && readPending()[sid]) setShow(true) }, [sid])
  const close = () => { if (sid) clearPending(sid); setShow(false) }
  return (
    <AnimatePresence>
      {show && (
        <Sheet key="treegrown" label="The passive tree grew" onClose={close} z={88} size="sm">
          <div className="p-6 text-center">
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">Passive tree update</div>
            <h2 className="mt-2 font-display text-2xl tracking-wide text-white">The tree just got twice as big</h2>
            <p className="mt-1 text-sm text-slate-300">Every ladder now has twice the nodes, and you have twice the points to spend on them. Your perks were reset for free so you can build again from scratch.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={close} className="h-12 cursor-pointer rounded-full border border-line text-sm font-bold text-slate-200 hover:border-slate-400">Later</button>
              <button onClick={() => { close(); navigate(paths.tree) }} className="cta-pulse h-12 cursor-pointer rounded-full bg-emerald-500 font-display text-xl tracking-wide text-black active:bg-emerald-400">Open the tree</button>
            </div>
          </div>
        </Sheet>
      )}
    </AnimatePresence>
  )
}
