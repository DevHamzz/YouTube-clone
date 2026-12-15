import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function ChipBar({ chips, active, onChange }) {
  const ref = useRef(null)
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 320, behavior: 'smooth' })

  return (
    <div className="chipbar">
      <button type="button" className="keycap keycap--paper keycap--sm keycap--icon chipbar__arrow" aria-label="Scroll categories left" onClick={() => scroll(-1)}>
        <ChevronLeft size={18} />
      </button>
      <div className="chipbar__scroll" ref={ref} role="tablist" aria-label="Categories">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={active === c}
            aria-pressed={active === c}
            className="keycap keycap--paper keycap--sm keycap--round chip"
            onClick={() => onChange(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <button type="button" className="keycap keycap--paper keycap--sm keycap--icon chipbar__arrow" aria-label="Scroll categories right" onClick={() => scroll(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
