import { useRef } from 'react'

// Rotary volume knob: drag around the dial, scroll, or use the arrow keys.
export default function Knob({ value, onChange, label = 'Volume' }) {
  const ref = useRef(null)
  const dragging = useRef(false)
  const angle = -135 + value * 270

  const fromPoint = (e) => {
    const r = ref.current.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    let deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90
    if (deg > 180) deg -= 360
    deg = Math.max(-135, Math.min(135, deg))
    onChange((deg + 135) / 270)
  }

  const step = (d) => onChange(Math.max(0, Math.min(1, value + d)))

  const ticks = Array.from({ length: 11 }, (_, i) => {
    const a = ((-135 + i * 27) * Math.PI) / 180
    const x1 = 36 + Math.sin(a) * 30
    const y1 = 36 - Math.cos(a) * 30
    const x2 = 36 + Math.sin(a) * 35
    const y2 = 36 - Math.cos(a) * 35
    return { x1, y1, x2, y2, lit: i / 10 <= value + 0.001 && value > 0 }
  })

  return (
    <div
      ref={ref}
      className="knob"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        fromPoint(e)
      }}
      onPointerMove={(e) => dragging.current && fromPoint(e)}
      onPointerUp={(e) => {
        dragging.current = false
        e.currentTarget.releasePointerCapture?.(e.pointerId)
      }}
      onWheel={(e) => step(e.deltaY < 0 ? 0.05 : -0.05)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') (e.preventDefault(), step(0.05))
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') (e.preventDefault(), step(-0.05))
        else if (e.key === 'Home') (e.preventDefault(), onChange(0))
        else if (e.key === 'End') (e.preventDefault(), onChange(1))
      }}
    >
      <svg className="knob__ticks" viewBox="0 0 72 72" aria-hidden="true">
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.lit ? '#FFC62E' : '#05060A'}
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="knob__cap">
        <div className="knob__dial" style={{ transform: `rotate(${angle}deg)` }}>
          <span className="knob__nub" />
        </div>
      </div>
    </div>
  )
}
