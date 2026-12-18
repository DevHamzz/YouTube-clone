import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Captions, ExternalLink, Keyboard, Pause, PictureInPicture2, Play, RectangleHorizontal, RotateCcw, RotateCw } from 'lucide-react'
import { playerBus } from '../player/bus'
import { formatDuration } from '../utils/format'
import { saveProgress } from '../utils/progress'
import { addWatch } from '../utils/activity'
import { useStore } from '../store/StoreContext'

const ORIGIN = 'https://www.youtube-nocookie.com'
const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const clamp = (n, a, b) => Math.min(b, Math.max(a, n))

export const SHORTCUTS = [
  ['K / Space', 'Play / pause'],
  ['J / L', 'Back / forward 10s'],
  ['← / →', 'Back / forward 5s'],
  ['↑ / ↓', 'Volume (hover the player)'],
  ['M', 'Mute'],
  ['F', 'Fullscreen'],
  ['T', 'Theatre mode'],
  ['C', 'Captions'],
  ['< / >', 'Slower / faster'],
  ['0–9', 'Jump to 0–90%'],
  ['Shift + N / P', 'Next / previous in playlist'],
]

// Real YouTube playback through the official embed iframe, wrapped in the same
// hardware bezel as the demo player. The IFrame API message channel gives us
// the clock, play state and speed, and lets us send seek / speed / volume commands.
//
// Limits (set by YouTube, not us): quality can't be forced from outside the iframe,
// and keys pressed while the video itself has focus are handled by YouTube's own player.
export default function YouTubePlayer({ video, theater, onTheater, onEnded, autoplay, onNext, onPrev, mini, start = 0 }) {
  const { state, dispatch } = useStore()
  const prefs = state.prefs || {}
  const savedAt = useRef(0)
  const speedSet = useRef(false)
  const wantRate = useRef(null)
  const frame = useRef(null)
  const deck = useRef(null)
  const lastState = useRef(-1)
  const endedCb = useRef(onEnded)
  endedCb.current = onEnded
  const hover = useRef(false)
  const live = useRef({ time: 0, duration: video.duration || 0, rate: 1, volume: 100, muted: false, playing: false })
  const [view, setView] = useState({ sec: 0, dur: video.duration || 0, rate: 1, playing: false })
  const [help, setHelp] = useState(false)
  const [err, setErr] = useState(null) // YouTube error code (101/150 = embedding disabled, 100 = unavailable)
  const [pip, setPip] = useState(false)
  const cc = !!prefs.captions
  const [startAt, setStartAt] = useState(Math.floor(start) || 0)
  const [reloaded, setReloaded] = useState(false) // true after a caption reload (keep playing)
  const canPip = typeof window !== 'undefined' && 'documentPictureInPicture' in window
  const [flash, setFlash] = useState('')
  const flashTimer = useRef(0)
  useEffect(() => () => clearTimeout(flashTimer.current), [])

  // Captions are switched by reloading at the current time with cc_load_policy — the
  // IFrame API has no dependable runtime switch for them.
  const build = useCallback(
    ({ start = 0, auto = autoplay, api = true } = {}) => {
      const p = new URLSearchParams({ autoplay: auto ? '1' : '0', rel: '0', modestbranding: '1', playsinline: '1' })
      if (api) {
        p.set('enablejsapi', '1')
        p.set('origin', window.location.origin)
      }
      if (cc) {
        p.set('cc_load_policy', '1')
        p.set('cc_lang_pref', 'en')
      }
      if (start > 0) p.set('start', String(start))
      return `${ORIGIN}/embed/${encodeURIComponent(video.id)}?${p}`
    },
    [video.id, autoplay, cc],
  )
  const src = useMemo(() => build({ start: startAt, auto: reloaded || autoplay }), [build, startAt, autoplay, reloaded])

  const cmd = useCallback((func, args = []) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), ORIGIN)
  }, [])

  const say = useCallback((t) => {
    setFlash(t)
    clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(''), 900)
  }, [])

  // save position when leaving the page / unmounting
  useEffect(
    () => () => {
      const L = live.current
      if (!video.live) saveProgress(video.id, L.time, L.duration)
    },
    [video.id, video.live],
  )

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== frame.current?.contentWindow) return
      let d = e.data
      if (typeof d === 'string') {
        try {
          d = JSON.parse(d)
        } catch {
          return
        }
      }
      const info = d?.info
      if (d?.event === 'onError' && typeof info === 'number') setErr(info)
      if (d?.event === 'infoDelivery' && info && typeof info === 'object') {
        const L = live.current
        if (typeof info.currentTime === 'number') L.time = info.currentTime
        if (typeof info.duration === 'number' && info.duration > 0) L.duration = info.duration
        if (typeof info.playbackRate === 'number') L.rate = info.playbackRate
        if (typeof info.volume === 'number') L.volume = info.volume
        if (typeof info.muted === 'boolean') L.muted = info.muted
        if (typeof info.playerState === 'number') L.playing = info.playerState === 1
        // remember how far you got (every ~5s while playing, and when paused)
        if (!video.live && L.duration > 30 && (Date.now() - savedAt.current > 5000 || (typeof info.playerState === 'number' && info.playerState !== 1))) {
          if (info.playerState === 1 && savedAt.current) addWatch(video.channel, Math.min(6, (Date.now() - savedAt.current) / 1000))
          savedAt.current = Date.now()
          saveProgress(video.id, L.time, L.duration)
        }
        // apply the default speed once the player is up
        if (!speedSet.current && typeof info.playerState === 'number' && info.playerState !== -1) {
          speedSet.current = true
          const want = Number(wantRate.current ?? prefs.speed) || 1
          if (want !== 1 && RATES.includes(want)) {
            frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'setPlaybackRate', args: [want] }), ORIGIN)
            L.rate = want
          }
        }
        // re-render at most once per second (or when speed / play state change)
        setView((v) => {
          const sec = Math.floor(L.time)
          return v.sec === sec && v.rate === L.rate && v.playing === L.playing && v.dur === L.duration
            ? v
            : { sec, dur: L.duration, rate: L.rate, playing: L.playing }
        })
      }
      const state = d?.event === 'onStateChange' ? info : d?.event === 'infoDelivery' ? info?.playerState : undefined
      if (typeof state !== 'number') return
      if (state === 0 && lastState.current !== 0) endedCb.current?.()
      lastState.current = state
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const listen = () =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), ORIGIN)

  // ── actions ──
  const seek = useCallback(
    (t) => {
      const L = live.current
      const to = clamp(t, 0, L.duration || t)
      cmd('seekTo', [to, true])
      L.time = to
      setView((v) => ({ ...v, sec: Math.floor(to) }))
    },
    [cmd],
  )
  const skip = useCallback(
    (d) => {
      if (video.live) return
      seek(live.current.time + d)
      say(`${d > 0 ? '+' : ''}${d}s`)
    },
    [seek, say, video.live],
  )
  const toggle = useCallback(() => {
    const L = live.current
    cmd(L.playing ? 'pauseVideo' : 'playVideo')
    L.playing = !L.playing
    setView((v) => ({ ...v, playing: L.playing }))
    say(L.playing ? 'PLAY' : 'PAUSE')
  }, [cmd, say])
  const setRate = useCallback(
    (r) => {
      live.current.rate = r
      cmd('setPlaybackRate', [r])
      setView((v) => ({ ...v, rate: r }))
      say(`${r}×`)
    },
    [cmd, say],
  )
  const stepRate = useCallback(
    (dir) => {
      const i = RATES.indexOf(live.current.rate)
      const next = RATES[clamp((i < 0 ? RATES.indexOf(1) : i) + dir, 0, RATES.length - 1)]
      setRate(next)
    },
    [setRate],
  )
  const volume = useCallback(
    (d) => {
      const v = clamp(Math.round(live.current.volume + d), 0, 100)
      live.current.volume = v
      cmd('setVolume', [v])
      if (v > 0) cmd('unMute')
      say(`VOL ${v}%`)
    },
    [cmd, say],
  )
  const mute = useCallback(() => {
    const L = live.current
    cmd(L.muted ? 'unMute' : 'mute')
    L.muted = !L.muted
    say(L.muted ? 'MUTED' : 'SOUND ON')
  }, [cmd, say])
  const fullscreen = useCallback(() => {
    const el = frame.current
    if (document.fullscreenElement) document.exitFullscreen()
    else el?.requestFullscreen?.().catch(() => {})
  }, [])

  const toggleCc = useCallback(() => {
    setStartAt(Math.floor(live.current.time))
    setReloaded(true)
    wantRate.current = live.current.rate
    speedSet.current = false // the reload resets speed; re-apply the current one
    dispatch({ type: 'pref', key: 'captions', value: !cc })
    say('Captions on/off')
  }, [say, dispatch, cc])

  // Chromium's Document Picture-in-Picture lets us float the real player in its own window.
  const openPip = useCallback(async () => {
    try {
      const w = await window.documentPictureInPicture.requestWindow({ width: 480, height: 270 })
      w.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'
      const f = w.document.createElement('iframe')
      f.src = build({ start: Math.floor(live.current.time), auto: true, api: false })
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      f.style.cssText = 'border:0;width:100vw;height:100vh'
      w.document.body.append(f)
      cmd('pauseVideo')
      setPip(true)
      w.addEventListener('pagehide', () => setPip(false))
    } catch {
      say('Picture-in-picture isn’t available here')
    }
  }, [build, cmd, say])

  // chapters / transcript lines seek through the bus
  useEffect(
    () =>
      playerBus.register({
        seek: (t) => {
          seek(t)
          cmd('playVideo')
          deck.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        },
        pause: () => cmd('pauseVideo'),
        time: () => live.current.time,
      }),
    [seek, cmd],
  )

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      if (t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      const active = hover.current || deck.current?.contains(document.activeElement)

      if (e.shiftKey && (k === 'n' || k === 'p')) {
        e.preventDefault()
        ;(k === 'n' ? onNext : onPrev)?.()
        return
      }
      if (k === ' ' && ['BUTTON', 'A'].includes(t?.tagName)) return
      if (k === ' ' || k === 'k') (e.preventDefault(), toggle())
      else if (k === 'j') skip(-10)
      else if (k === 'l') skip(10)
      else if (k === 'arrowleft') skip(-5)
      else if (k === 'arrowright') skip(5)
      else if (k === 'arrowup' && active) (e.preventDefault(), volume(5))
      else if (k === 'arrowdown' && active) (e.preventDefault(), volume(-5))
      else if (k === 'm') mute()
      else if (k === 'f') fullscreen()
      else if (k === 't') onTheater?.()
      else if (k === 'c') toggleCc()
      else if (k === '>' || (e.shiftKey && k === '.')) stepRate(1)
      else if (k === '<' || (e.shiftKey && k === ',')) stepRate(-1)
      else if (k === '?' || (e.shiftKey && k === '/')) setHelp((h) => !h)
      else if (/^[0-9]$/.test(k) && live.current.duration && !video.live) {
        seek((Number(k) / 10) * live.current.duration)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, skip, volume, mute, fullscreen, stepRate, seek, onTheater, onNext, onPrev, toggleCc, video.live])

  const dur = view.dur || video.duration || 0

  return (
    <section
      ref={deck}
      className={`deck deck--yt ${theater ? 'is-theater' : ''}`}
      aria-label="Video player"
      onMouseEnter={() => (hover.current = true)}
      onMouseLeave={() => (hover.current = false)}
    >
      <span className="screw screw--tl" aria-hidden="true" />
      <span className="screw screw--tr" aria-hidden="true" />

      <div className="deck__screen deck__screen--yt">
        <iframe
          ref={frame}
          className="deck__frame"
          src={src}
          title={video.title}
          onLoad={listen}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        <div className="deck__glass deck__glass--light" aria-hidden="true" />
        {video.live && <span className="deck__live">LIVE</span>}
        {flash && <div className="deck__osd" role="status">{flash}</div>}
        {pip && !err && (
          <div className="deck__blocked" role="status">
            <strong>Playing in picture-in-picture</strong>
            <span>Close the small window to come back here.</span>
          </div>
        )}
        {err != null && (
          <div className="deck__blocked" role="alert">
            <strong>{err === 100 ? 'This video isn’t available' : 'This video can’t be played here'}</strong>
            <span>
              {err === 100
                ? 'It may have been removed or made private.'
                : err === 101 || err === 150
                  ? 'The owner doesn’t allow it to be embedded on other sites.'
                  : 'YouTube couldn’t play it in this player.'}
            </span>
            <a className="keycap keycap--yellow keycap--sm" href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> Watch on YouTube
            </a>
          </div>
        )}
      </div>

      {!mini && (
        <div className="deck__panel deck__panel--yt">
          <div className="deck__row">
            <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label="Back 10 seconds" disabled={video.live} onClick={() => skip(-10)}>
              <RotateCcw size={17} />
            </button>
            <button type="button" className="keycap keycap--red keycap--sm keycap--icon" aria-label={view.playing ? 'Pause' : 'Play'} onClick={toggle}>
              {view.playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label="Forward 10 seconds" disabled={video.live} onClick={() => skip(10)}>
              <RotateCw size={17} />
            </button>
            <div className="lcd">
              <span>
                {video.live ? '● LIVE' : `${formatDuration(view.sec)} / ${formatDuration(dur)}`}
              </span>
            </div>
            <label className="deck__speed">
              <span className="sr-only">Playback speed</span>
              <select value={RATES.includes(view.rate) ? view.rate : 1} onChange={(e) => setRate(Number(e.target.value))} aria-label="Playback speed">
                {RATES.map((r) => <option key={r} value={r}>{r === 1 ? 'Normal' : `${r}×`}</option>)}
              </select>
            </label>
            <span className="deck__spacer" />
            <a
              className="keycap keycap--yellow keycap--sm"
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} /> <span className="deck__oy">Open on YouTube</span>
            </a>
            <button type="button" className="keycap keycap--paper keycap--sm keycap--icon" aria-label="Captions" aria-pressed={cc} onClick={toggleCc}>
              <Captions size={18} />
            </button>
            {canPip && (
              <button type="button" className="keycap keycap--paper keycap--sm keycap--icon" aria-label="Picture in picture" onClick={openPip}>
                <PictureInPicture2 size={18} />
              </button>
            )}
            <button type="button" className="keycap keycap--paper keycap--sm keycap--icon" aria-label="Keyboard shortcuts" aria-pressed={help} onClick={() => setHelp((h) => !h)}>
              <Keyboard size={18} />
            </button>
            <button
              type="button"
              className="keycap keycap--black keycap--sm keycap--icon deck__theater"
              aria-label="Theater mode"
              aria-pressed={!!theater}
              onClick={onTheater}
            >
              <RectangleHorizontal size={18} />
            </button>
          </div>
          {help && (
            <dl className="shortcuts" aria-label="Keyboard shortcuts">
              {SHORTCUTS.map(([k, d]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
              <p className="shortcuts__note">Click outside the video first — while the video itself has focus, YouTube’s own player handles the keys. Quality is chosen automatically by YouTube.</p>
            </dl>
          )}
        </div>
      )}

      <span className="screw screw--bl" aria-hidden="true" />
      <span className="screw screw--br" aria-hidden="true" />
    </section>
  )
}
