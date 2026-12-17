import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom'
import {
  Bell, Clock, History, Keyboard, Menu, Mic, Moon, Plus, Radio, Search, Settings, Sun, ThumbsUp, Upload, Video, X,
  Download, ArrowLeft,
} from 'lucide-react'
import Logo from './Logo'
import Avatar from './Avatar'
import Switch from './Switch'
import { Popover } from './MenuButton'
import QuotaMeter from './QuotaMeter'
import { getChannel, suggest } from '../data'
import { buildProfile } from '../utils/interests'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { useClickOutside, useDebouncedValue } from '../utils/hooks'
import { useNotifications } from '../utils/useNotifications'
import { useInstall } from '../utils/pwa'

export default function Header({ onMenu }) {
  const nav = useNavigate()
  const loc = useLocation()
  const [params] = useSearchParams()
  const { state, dispatch } = useStore()
  const toast = useToast()

  const current = loc.pathname === '/results' ? params.get('search_query') || '' : ''
  const [q, setQ] = useState(current)
  const [focus, setFocus] = useState(false)
  const [searching, setSearching] = useState(false) // mobile: full-width search mode
  const [listening, setListening] = useState(false)
  const inputRef = useRef(null)
  const boxRef = useRef(null)
  const lastGo = useRef({ q: '', at: 0 })
  const dq = useDebouncedValue(q, 150)

  useEffect(() => setQ(current), [current])
  useClickOutside(boxRef, () => setFocus(false), focus)

  // "/" focuses the search field, like the real thing.
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      const slash = e.key === '/' && !typing && !e.metaKey && !e.ctrlKey
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (slash || ctrlK) {
        e.preventDefault()
        setSearching(true) // on phones this opens the full-width search bar
        setTimeout(() => (inputRef.current?.focus(), inputRef.current?.select()), 30)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const profile = useMemo(() => buildProfile({ searchLog: state.searchLog }), [state.searchLog])

  const suggestions = useMemo(() => {
    // Suggestions are local-only: typing never calls the YouTube API.
    if (!dq.trim()) return state.searches.map((text) => ({ text, recent: true }))
    // Your own frequent searches that match what you're typing come first.
    const needle = dq.trim().toLowerCase()
    const mine = (profile.topics || [])
      .filter((tp) => tp.q.toLowerCase().includes(needle) && tp.q.toLowerCase() !== needle)
      .slice(0, 3)
      .map((tp) => ({ text: tp.q, recent: true }))
    const seen = new Set(mine.map((m) => m.text.toLowerCase()))
    const rest = suggest(dq).filter((t) => !seen.has(t.toLowerCase())).map((text) => ({ text }))
    return [...mine, ...rest].slice(0, 8)
  }, [dq, state.searches, profile])

  const go = (text) => {
    const t = text.trim()
    if (!t) return
    // Ignore accidental double-submits of the same query (each search costs quota).
    const now = Date.now()
    if (lastGo.current.q === t.toLowerCase() && now - lastGo.current.at < 800) return
    lastGo.current = { q: t.toLowerCase(), at: now }
    dispatch({ type: 'search', q: t, t: Date.now() })
    setFocus(false)
    setSearching(false)
    inputRef.current?.blur()
    nav(`/results?search_query=${encodeURIComponent(t)}`)
  }

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      toast("Voice search isn't supported in this browser")
      return
    }
    const rec = new SR()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = () => {
      setListening(false)
      toast("Couldn't hear you — try again")
    }
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript
      setQ(text)
      go(text)
    }
    rec.start()
  }

  const notifs = useNotifications()
  const inst = useInstall()
  const unread = notifs.items.filter((n) => !state.readNotifs.includes(n.id))
  const night = state.theme === 'night'

  return (
    <header className={`header ${searching ? 'is-searching' : ''}`}>
      <div className="header__left">
        <button type="button" className="keycap keycap--paper keycap--icon" aria-label="Toggle navigation menu" onClick={onMenu}>
          <Menu size={22} />
        </button>
        <Logo />
      </div>

      <form
        className="search"
        role="search"
        ref={boxRef}
        onSubmit={(e) => {
          e.preventDefault()
          go(q)
        }}
      >
        <button
          type="button"
          className="keycap keycap--paper keycap--icon search__back"
          aria-label="Close search"
          onClick={() => (setSearching(false), setFocus(false))}
        >
          <ArrowLeft size={22} />
        </button>
        <div className="search__field inset">
          <input
            ref={inputRef}
            type="search"
            value={q}
            placeholder="Search"
            aria-label="Search"
            autoComplete="off"
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setFocus(true)}
          />
          {q && (
            <button type="button" className="search__clear" aria-label="Clear search" onClick={() => (setQ(''), inputRef.current?.focus())}>
              <X size={18} />
            </button>
          )}
        </div>
        <button type="submit" className="keycap keycap--blue keycap--icon" aria-label="Search">
          <Search size={20} />
        </button>
        <button
          type="button"
          className={`keycap keycap--black keycap--icon search__mic ${listening ? 'is-listening' : ''}`}
          aria-label="Search with your voice"
          aria-pressed={listening}
          onClick={startVoice}
        >
          <Mic size={20} />
        </button>

        {focus && suggestions.length > 0 && (
          <ul className="suggest panel" role="listbox">
            {suggestions.map((s) => (
              <li key={s.text} role="option" aria-selected="false">
                <button
                  type="button"
                  className="suggest__item"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => (setQ(s.text), go(s.text))}
                >
                  {s.recent ? <History size={18} /> : <Search size={18} />}
                  <span className="clamp-1">{s.text}</span>
                </button>
                {s.recent && (
                  <button
                    type="button"
                    className="suggest__rm"
                    aria-label={`Remove ${s.text} from history`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => dispatch({ type: 'removeSearch', q: s.text })}
                  >
                    <X size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </form>

      <button
        type="button"
        className="keycap keycap--blue keycap--icon search__open"
        aria-label="Search"
        onClick={() => {
          setSearching(true)
          setTimeout(() => inputRef.current?.focus(), 30)
        }}
      >
        <Search size={20} />
      </button>

      <div className="header__right">
        <button
          type="button"
          className="keycap keycap--paper keycap--icon"
          aria-label={night ? 'Switch to light mode' : 'Switch to night mode'}
          onClick={() => dispatch({ type: 'theme' })}
        >
          {night ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <Popover
          label="Create"
          triggerClass="keycap keycap--paper header__create"
          trigger={
            <>
              <Plus size={20} />
              <span>Create</span>
            </>
          }
          panelClass="menu"
        >
          {(close) => (
            <ul role="menu">
              <li>
                <button type="button" className="menu__item" onClick={() => (close(), nav('/uploads'))}>
                  <Upload size={18} />
                  <span>Upload video</span>
                </button>
              </li>
              {[
                [<Radio size={18} key="r" />, 'Go live'],
                [<Video size={18} key="v" />, 'Create a Short'],
              ].map(([icon, label]) => (
                <li key={label}>
                  <button type="button" className="menu__item" onClick={() => (close(), toast(`${label} is not part of this demo`))}>
                    {icon}
                    <span>{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover>

        <Popover
          label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`}
          triggerClass="keycap keycap--paper keycap--icon header__bell"
          trigger={
            <>
              <Bell size={20} />
              {unread.length > 0 && <span className="bell-count">{unread.length}</span>}
            </>
          }
          panelClass="notifs panel"
        >
          {(close) => (
            <>
              <div className="notifs__head">
                <strong>Notifications</strong>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => dispatch({ type: 'readAllNotifs', ids: [...new Set([...state.readNotifs, ...notifs.items.map((n) => n.id)])].slice(-300) })}
                >
                  Mark all read
                </button>
              </div>
              {notifs.items.length === 0 && (
                <p className="notifs__empty">
                  {notifs.loading
                    ? 'Checking your subscriptions…'
                    : notifs.live
                      ? 'No new uploads in the last 2 weeks. Subscribe to YouTube channels to get alerts here.'
                      : 'No notifications.'}
                </p>
              )}
              <ul>
                {notifs.items.map((n) => {
                  const ch = getChannel(n.ch)
                  const read = state.readNotifs.includes(n.id)
                  return (
                    <li key={n.id}>
                      <Link
                        to={n.to}
                        className={`notif ${read ? '' : 'is-unread'}`}
                        onClick={() => (dispatch({ type: 'readNotif', id: n.id }), close())}
                      >
                        <Avatar channel={ch} size={40} />
                        <span className="notif__text">
                          <span className="clamp-2">{n.text}</span>
                          <small>{n.when}</small>
                        </span>
                        {!read && <i className="led led--red is-on" aria-label="Unread" />}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Popover>

        <Popover label="Your account" triggerClass="header__me" trigger={<Avatar name="You" color="#12388F" size={42} />} panelClass="menu menu--wide">
          {(close) => (
            <>
              <div className="me">
                <Avatar name="You" color="#12388F" size={48} />
                <div>
                  <strong>Your channel</strong>
                  <small>@you</small>
                </div>
              </div>
              <ul role="menu">
                <li>
                  <Link to="/history" className="menu__item" onClick={close}><History size={18} /><span>History</span></Link>
                </li>
                <li>
                  <Link to="/watch-later" className="menu__item" onClick={close}><Clock size={18} /><span>Watch later</span></Link>
                </li>
                <li>
                  <Link to="/liked" className="menu__item" onClick={close}><ThumbsUp size={18} /><span>Liked videos</span></Link>
                </li>
                <li className="menu__div" role="separator" />
                <li><QuotaMeter /></li>
                <li className="menu__div" role="separator" />
                <li className="menu__item menu__item--static">
                  {night ? <Moon size={18} /> : <Sun size={18} />}
                  <span>Night mode</span>
                  <Switch checked={night} onChange={() => dispatch({ type: 'theme' })} label="Night mode" />
                </li>
                <li>
                  <button type="button" className="menu__item" onClick={() => (close(), toast('Shortcuts: / search · k play · f fullscreen · m mute · t theater'))}>
                    <Keyboard size={18} /><span>Keyboard shortcuts</span>
                  </button>
                </li>
                {!inst.installed && (inst.canPrompt || inst.ios) && (
                  <li>
                    <button
                      type="button"
                      className="menu__item"
                      onClick={async () => {
                        close()
                        if (inst.canPrompt) (await inst.install()) && toast('NeuTube installed')
                        else toast('On iPhone: tap Share, then “Add to Home Screen”')
                      }}
                    >
                      <Download size={18} /><span>Install NeuTube</span>
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="menu__item" onClick={() => (close(), nav('/settings'))}>
                    <Settings size={18} /><span>Settings</span>
                  </button>
                </li>
              </ul>
            </>
          )}
        </Popover>
      </div>
    </header>
  )
}
