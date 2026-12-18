import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import BottomNav from './components/BottomNav'
import Home from './pages/Home'
import Watch from './pages/Watch'
const Activity = lazy(() => import('./pages/Activity'))
const Uploads = lazy(() => import('./pages/Uploads'))
const Settings = lazy(() => import('./pages/Settings'))
const Results = lazy(() => import('./pages/Results'))
const Channel = lazy(() => import('./pages/Channel'))
const Shorts = lazy(() => import('./pages/Shorts'))
const Library = lazy(() => import('./pages/Library'))
const LibraryList = lazy(() => import('./pages/Library').then((m) => ({ default: m.LibraryList })))
const Subscriptions = lazy(() => import('./pages/Subscriptions'))
const Trending = lazy(() => import('./pages/Trending'))
const Playlist = lazy(() => import('./pages/Playlist'))
import NotFound from './pages/NotFound'
import { SaveDialogProvider } from './components/SaveToPlaylist'
import { ShareProvider } from './components/ShareDialog'
import { RouteSeo } from './utils/seo'
import { useStore } from './store/StoreContext'
import { useMediaQuery } from './utils/hooks'
import { useOnline } from './utils/pwa'

export default function App() {
  const loc = useLocation()
  const { state, dispatch } = useStore()
  const narrow = useMediaQuery('(max-width: 1000px)')
  const isWatch = loc.pathname === '/watch'
  const drawerMode = narrow || isWatch
  const [drawer, setDrawer] = useState(false)
  const online = useOnline()
  const mainRef = useRef(null)
  const firstRoute = useRef(true)
  const [announce, setAnnounce] = useState('')

  // Move focus to the page and announce it after navigation, so keyboard and
  // screen-reader users aren't left on the link they just activated.
  useEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false
      return undefined
    }
    mainRef.current?.focus({ preventScroll: true })
    const t = setTimeout(() => setAnnounce(document.title), 400)
    return () => clearTimeout(t)
  }, [loc.pathname])

  useEffect(() => setDrawer(false), [loc.pathname, loc.search])
  useEffect(() => {
    if (!isWatch) window.scrollTo(0, 0)
  }, [loc.pathname, isWatch])

  const mode = drawerMode ? 'drawer' : state.collapsed ? 'mini' : 'full'
  const onMenu = () => (drawerMode ? setDrawer((o) => !o) : dispatch({ type: 'collapsed' }))

  return (
    <SaveDialogProvider>
    <ShareProvider>
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <Header onMenu={onMenu} />
      <Sidebar mode={mode} open={drawer} onClose={() => setDrawer(false)} />
      {!online && (
        <div className="offline" role="status">
          You’re offline — showing what’s saved on this device.
        </div>
      )}
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
      <main id="main" ref={mainRef} tabIndex={-1} className={`main main--${mode === 'drawer' ? 'none' : mode}`}>
        <RouteSeo />
        <Suspense fallback={<div className="route-wait" role="status" aria-label="Loading page"><div className="skel" /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/watch" element={<Watch />} />
          <Route path="/results" element={<Results />} />
          <Route path="/channel/:id" element={<Channel />} />
          <Route path="/shorts" element={<Shorts />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/library" element={<Library />} />
          <Route path="/history" element={<LibraryList kind="history" />} />
          <Route path="/watch-later" element={<LibraryList kind="watch-later" />} />
          <Route path="/liked" element={<LibraryList kind="liked" />} />
          <Route path="/playlist/:id" element={<Playlist />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/uploads" element={<Uploads />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/trending" element={<Trending />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </main>
      <BottomNav />
    </div>
    </ShareProvider>
    </SaveDialogProvider>
  )
}
