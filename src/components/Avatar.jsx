import { useState } from 'react'

export default function Avatar({ channel, name, color, size = 40, src }) {
  const [bad, setBad] = useState(false)
  const c = color || channel?.color || '#12388F'
  const label = name || channel?.name || '?'
  const img = src ?? channel?.thumb
  const initials = label
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  const onYellow = c.toLowerCase() === '#e3a400'
  return (
    <span
      className="avatar"
      style={{ '--s': `${size}px`, '--c': c, color: onYellow ? '#0B0B10' : '#FFF6E0' }}
      aria-hidden="true"
    >
      {img && !bad ? (
        <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />
      ) : (
        initials
      )}
    </span>
  )
}

export function Verified() {
  return (
    <span className="verified" title="Verified" aria-label="Verified">
      <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true">
        <path d="M2 6.5l2.6 2.6L10 3.4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
