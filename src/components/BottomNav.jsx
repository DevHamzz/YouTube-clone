import { Link, useLocation } from 'react-router-dom'
import { House, Library, Users, Zap } from 'lucide-react'

const ITEMS = [
  { to: '/', label: 'Home', icon: House },
  { to: '/shorts', label: 'Shorts', icon: Zap },
  { to: '/subscriptions', label: 'Subs', icon: Users },
  { to: '/library', label: 'Library', icon: Library },
]

// Mobile-only tab bar (hidden by CSS on wider screens).
export default function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav className="bottomnav" aria-label="Quick navigation">
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} className={`bottomnav__item ${pathname === to ? 'is-active' : ''}`}>
          <Icon size={22} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}
