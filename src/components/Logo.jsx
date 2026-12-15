import { Link } from 'react-router-dom'

// Original NeoTube mark: a glossy red "key" with a play triangle.
export default function Logo({ compact = false }) {
  return (
    <Link to="/" className="logo" aria-label="NeoTube home">
      <span className="logo__badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M8 5.2v13.6L19.4 12z" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="logo__word">
          Neo<b>Tube</b>
        </span>
      )}
    </Link>
  )
}
