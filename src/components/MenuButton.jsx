import { useEffect, useRef, useState } from 'react'
import { EllipsisVertical } from 'lucide-react'
import { useClickOutside } from '../utils/hooks'

// Generic popover: `trigger` is the button content, `children` the panel (node or fn(close)).
export function Popover({ trigger, children, label, align = 'right', className = '', triggerClass = 'icon-btn', panelClass = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickOutside(ref, () => setOpen(false), open)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)
  return (
    <div className={`pop ${className}`} ref={ref}>
      <button
        type="button"
        className={triggerClass}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen((o) => !o)
        }}
      >
        {trigger}
      </button>
      {open && (
        <div className={`pop__panel pop__panel--${align} ${panelClass}`}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}

// Three-dot style action menu.
export default function MenuButton({ items, label = 'More actions', align = 'right', icon = <EllipsisVertical size={20} />, className = '' }) {
  return (
    <Popover trigger={icon} label={label} align={align} className={className} panelClass="menu">
      {(close) => (
        <ul role="menu">
          {items.filter(Boolean).map((it, i) =>
            it.divider ? (
              <li key={i} className="menu__div" role="separator" />
            ) : (
              <li key={i} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className={`menu__item ${it.danger ? 'is-danger' : ''}`}
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    close()
                    it.onClick?.()
                  }}
                >
                  {it.icon}
                  <span>{it.label}</span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </Popover>
  )
}
