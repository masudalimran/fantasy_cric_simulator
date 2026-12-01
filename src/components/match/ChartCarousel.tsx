import { useRef, useState } from 'react'

/**
 * One chart shown at a time: a native swipe on a phone, a scroll (wheel or the arrow buttons) on a bigger screen.
 * Each child is a full "page"; dots below show which one and jump to it.
 */
export function ChartCarousel({ children }: { children: React.ReactNode[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const n = children.length

  const goTo = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })
  const onScroll = () => { if (track.current) setPage(Math.round(track.current.scrollLeft / Math.max(1, track.current.clientWidth))) }

  if (n === 0) return null
  return (
    <div className="relative mb-4">
      <div ref={track} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children.map((c, i) => <div key={i} className="w-full shrink-0 snap-center">{c}</div>)}
      </div>
      {n > 1 && (
        <>
          <button
            onClick={() => goTo(page - 1)} disabled={page === 0} aria-label="Previous chart"
            className="absolute left-0 top-1/2 hidden h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white disabled:opacity-0 sm:grid"
          >‹</button>
          <button
            onClick={() => goTo(page + 1)} disabled={page === n - 1} aria-label="Next chart"
            className="absolute right-0 top-1/2 hidden h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white disabled:opacity-0 sm:grid"
          >›</button>
          <div className="mt-1.5 flex justify-center gap-1.5" role="tablist" aria-label="Charts">
            {children.map((_, i) => (
              <button key={i} role="tab" aria-selected={i === page} aria-label={`Chart ${i + 1} of ${n}`} onClick={() => goTo(i)} className={`h-1.5 w-5 cursor-pointer rounded-full transition ${i === page ? 'bg-white' : 'bg-white/20'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
