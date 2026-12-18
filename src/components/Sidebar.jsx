import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BarChart3, Clock, Flame, Gamepad2, GraduationCap, ListVideo, Trophy, History, House, Library, Music, Newspaper, Podcast, Radio, ThumbsUp, Upload, Users, Zap } from 'lucide-react'
import Avatar from './Avatar'
import { getChannel } from '../data'
import { useStore } from '../store/StoreContext'

const MAIN = [
  { to: '/', label: 'Home', icon: House },
  { to: '/shorts', label: 'Shorts', icon: Zap },
  { to: '/subscriptions', label: 'Subscriptions', icon: Users },
]

const YOU = [
  { to: '/library', label: 'Library', icon: Library },
  { to: '/history', label: 'History', icon: History },
  { to: '/watch-later', label: 'Watch later', icon: Clock },
  { to: '/liked', label: 'Liked videos', icon: ThumbsUp },
  { to: '/uploads', label: 'Your videos', icon: Upload },
  { to: '/activity', label: 'Your activity', icon: BarChart3 },
]

const EXPLORE = [
  { to: '/trending', label: 'Trending', icon: Flame },
  { to: '/trending?tab=Music', label: 'Music', icon: Music },
  { to: '/trending?tab=Live', label: 'Live', icon: Radio },
  { to: '/trending?tab=News', label: 'News', icon: Newspaper },
  { to: '/trending?tab=Gaming', label: 'Gaming', icon: Gamepad2 },
  { to: '/trending?tab=Sports', label: 'Sports', icon: Trophy },
  { to: '/trending?tab=Learning', label: 'Learning', icon: GraduationCap },
  { to: '/trending?tab=Podcasts', label: 'Podcasts', icon: Podcast },
]

function isActive(to, loc) {
  const [path, query] = to.split('?')
  if (loc.pathname !== path) return false
  if (query) return loc.search.includes(query)
  return path !== '/trending' || !loc.search.includes('tab=')
}

function Item({ item, loc, mini }) {
  const Icon = item.icon
  const active = isActive(item.to, loc)
  return (
    <li>
      <Link to={item.to} className={`side-item ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
        <Icon size={22} />
        <span>{item.label}</span>
      </Link>
    </li>
  )
}

export default function Sidebar({ mode, open, onClose }) {
  const loc = useLocation()
  const { state } = useStore()
  const mini = mode === 'mini'
  const drawer = mode === 'drawer'

  useEffect(() => {
    if (!drawer || !open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer, open, onClose])

  return (
    <>
      {drawer && open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <nav
        className={`sidebar sidebar--${mode} ${drawer && open ? 'is-open' : ''}`}
        aria-label="Primary"
        aria-hidden={drawer && !open ? 'true' : undefined}
        inert={drawer && !open ? true : undefined}
      >
        <ul>{MAIN.map((i) => <Item key={i.to} item={i} loc={loc} mini={mini} />)}</ul>

        {mini ? (
          <ul>{YOU.slice(0, 2).map((i) => <Item key={i.to} item={i} loc={loc} mini={mini} />)}</ul>
        ) : (
          <>
            <hr className="side-rule" />
            <h2 className="side-head">You</h2>
            <ul>
              {YOU.map((i) => <Item key={i.to} item={i} loc={loc} />)}
              {(state.playlists || []).slice(0, 6).map((pl) => (
                <Item key={pl.id} item={{ to: `/playlist/${pl.id}`, label: pl.name, icon: ListVideo }} loc={loc} />
              ))}
            </ul>

            <hr className="side-rule" />
            <h2 className="side-head">Subscriptions</h2>
            <ul>
              {state.subs.map((id) => {
                const ch = getChannel(id)
                if (!ch) return null
                const to = `/channel/${id}`
                const active = loc.pathname === to
                return (
                  <li key={id}>
                    <Link to={to} className={`side-item ${active ? 'is-active' : ''}`}>
                      <Avatar channel={ch} size={26} />
                      <span className="clamp-1">{ch.name}</span>
                    </Link>
                  </li>
                )
              })}
              {state.subs.length === 0 && <li className="side-empty">Subscribe to channels to see them here.</li>}
            </ul>

            <hr className="side-rule" />
            <h2 className="side-head">Explore</h2>
            <ul>{EXPLORE.map((i) => <Item key={i.to} item={i} loc={loc} />)}</ul>

            <hr className="side-rule" />
            <p className="side-foot">
              About · Press · Copyright · Contact
              <br />
              <span>© 2026 NeuTube. A demo clone built with React + Vite.</span>
            </p>
          </>
        )}
      </nav>
    </>
  )
}
