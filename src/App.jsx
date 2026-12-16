import { useEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import BottomNav from './components/BottomNav'
import Home from './pages/Home'
import Watch from './pages/Watch'
import Results from './pages/Results'
import Channel from './pages/Channel'
import Shorts from './pages/Shorts'
import Library, { LibraryList } from './pages/Library'
import Subscriptions from './pages/Subscriptions'
import Trending from './pages/Trending'
import Playlist from './pages/Playlist'
import NotFound from './pages/NotFound'
import { SaveDialogProvider } from './components/SaveToPlaylist'
import { useStore } from './store/StoreContext'
import { useMediaQuery } from './utils/hooks'

export default function App() {
  const loc = useLocation()
  const { state, dispatch } = useStore()
  const narrow = useMediaQuery('(max-width: 1000px)')
  const isWatch = loc.pathname === '/watch'
  const drawerMode = narrow || isWatch
  const [drawer, setDrawer] = useState(false)

  useEffect(() => setDrawer(false), [loc.pathname, loc.search])
  useEffect(() => {
    if (!isWatch) window.scrollTo(0, 0)
  }, [loc.pathname, isWatch])

  const mode = drawerMode ? 'drawer' : state.collapsed ? 'mini' : 'full'
  const onMenu = () => (drawerMode ? setDrawer((o) => !o) : dispatch({ type: 'collapsed' }))

  return (
    <SaveDialogProvider>
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <Header onMenu={onMenu} />
      <Sidebar mode={mode} open={drawer} onClose={() => setDrawer(false)} />
      <main id="main" className={`main main--${mode === 'drawer' ? 'none' : mode}`}>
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
          <Route path="/trending" element={<Trending />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
    </SaveDialogProvider>
  )
}
