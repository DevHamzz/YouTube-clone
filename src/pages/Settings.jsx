import { useRef } from 'react'
import { Link } from 'react-router-dom'
import Switch from '../components/Switch'
import { getRegion, setRegion, DEFAULT_REGION } from '../api/config'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { useDocumentTitle } from '../utils/hooks'

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const REGIONS = [
  ['NG', 'Nigeria'], ['GH', 'Ghana'], ['KE', 'Kenya'], ['ZA', 'South Africa'], ['EG', 'Egypt'],
  ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'],
  ['IN', 'India'], ['PK', 'Pakistan'], ['AE', 'United Arab Emirates'], ['SA', 'Saudi Arabia'],
  ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'], ['IT', 'Italy'], ['BR', 'Brazil'],
  ['MX', 'Mexico'], ['JP', 'Japan'], ['KR', 'South Korea'], ['ID', 'Indonesia'], ['PH', 'Philippines'],
]

// What gets backed up: everything saved on this device except uploaded video files.
const BACKUP_KEYS = ['neotube:v1', 'neotube:progress', 'neotube:activity', 'neotube:region']

function exportData() {
  const data = {}
  BACKUP_KEYS.forEach((k) => {
    try {
      const v = localStorage.getItem(k)
      if (v != null) data[k] = v
    } catch {
      /* ignore */
    }
  })
  const blob = new Blob([JSON.stringify({ app: 'neutube', version: 1, exported: new Date().toISOString(), data }, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `neutube-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

async function importData(file) {
  const json = JSON.parse(await file.text())
  if (json?.app !== 'neutube' || typeof json.data !== 'object') throw new Error('not a NeuTube backup')
  const main = JSON.parse(json.data['neotube:v1'] || 'null')
  if (!main || typeof main !== 'object' || Array.isArray(main)) throw new Error('backup is empty or damaged')
  BACKUP_KEYS.forEach((k) => {
    if (typeof json.data[k] === 'string') localStorage.setItem(k, json.data[k])
  })
}

function Row({ title, text, children }) {
  return (
    <div className="setrow">
      <div>
        <strong>{title}</strong>
        {text && <p>{text}</p>}
      </div>
      <div className="setrow__ctl">{children}</div>
    </div>
  )
}

export default function Settings() {
  useDocumentTitle('Settings')
  const { state, dispatch } = useStore()
  const toast = useToast()
  const prefs = state.prefs || {}
  const region = getRegion()
  const regions = REGIONS.some(([c]) => c === region) ? REGIONS : [[region, region], ...REGIONS]
  const mutedCount = Object.keys(state.muted?.channels || {}).length + Object.keys(state.muted?.topics || {}).length
  const fileIn = useRef(null)
  const set = (key, value) => dispatch({ type: 'pref', key, value })

  return (
    <div className="listpage settings">
      <h1 className="page-title">Settings</h1>

      <section className="panel setsec" aria-labelledby="s-play">
        <h2 id="s-play">Playback</h2>
        <Row title="Start playing automatically" text="Begin playback as soon as a video opens.">
          <Switch checked={prefs.autostart !== false} onChange={(v) => set('autostart', v)} label="Start playing automatically" />
        </Row>
        <Row title="Autoplay next video" text="When a video ends, play the next suggestion.">
          <Switch checked={state.autoplay} onChange={(v) => dispatch({ type: 'autoplay', value: v })} label="Autoplay next video" />
        </Row>
        <Row title="Default speed" text="Used for every YouTube and demo video you open.">
          <select className="setsel" value={prefs.speed || 1} onChange={(e) => set('speed', Number(e.target.value))} aria-label="Default playback speed">
            {SPEEDS.map((r) => <option key={r} value={r}>{r === 1 ? 'Normal' : `${r}×`}</option>)}
          </select>
        </Row>
        <Row title="Captions" text="Turn subtitles on by default when a video has them.">
          <Switch checked={!!prefs.captions} onChange={(v) => set('captions', v)} label="Captions on by default" />
        </Row>
      </section>

      <section className="panel setsec" aria-labelledby="s-reg">
        <h2 id="s-reg">Region</h2>
        <Row title="Country for Trending" text={`Sets which country’s trending and popular videos you see. Default: ${DEFAULT_REGION}.`}>
          <select
            className="setsel"
            value={region}
            aria-label="Region"
            onChange={(e) => {
              setRegion(e.target.value)
              toast('Region updated — reloading')
              setTimeout(() => window.location.reload(), 500)
            }}
          >
            {regions.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </Row>
      </section>

      <section className="panel setsec" aria-labelledby="s-look">
        <h2 id="s-look">Appearance</h2>
        <Row title="Night mode" text="Dark theme for low light.">
          <Switch checked={state.theme === 'night'} onChange={() => dispatch({ type: 'theme' })} label="Night mode" />
        </Row>
      </section>

      <section className="panel setsec" aria-labelledby="s-data">
        <h2 id="s-data">Your data</h2>
        <Row title="Back up" text="Download your subscriptions, playlists, history, settings and watch progress as one file. Uploaded videos are not included.">
          <button type="button" className="keycap keycap--blue keycap--sm" onClick={() => (exportData(), toast('Backup saved to your downloads'))}>Export</button>
        </Row>
        <Row title="Restore" text="Load a backup file on this or another device. It replaces what is saved here.">
          <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => fileIn.current?.click()}>Import</button>
          <input
            ref={fileIn}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (!window.confirm('Replace what is saved on this device with the backup?')) return
              try {
                await importData(f)
                toast('Backup restored — reloading')
                setTimeout(() => window.location.reload(), 600)
              } catch (err) {
                toast(`Could not restore: ${err.message}`)
              }
            }}
          />
        </Row>
        <Row title="Activity" text="Watch-time statistics stay on this device.">
          <Link to="/activity" className="keycap keycap--paper keycap--sm">View</Link>
        </Row>
      </section>

      <section className="panel setsec" aria-labelledby="s-feed">
        <h2 id="s-feed">Your feed</h2>
        <Row title="“Not interested” choices" text={mutedCount ? `${mutedCount} channels and topics are being shown less.` : 'Nothing is being hidden yet.'}>
          <button type="button" className="keycap keycap--paper keycap--sm" disabled={!mutedCount} onClick={() => (dispatch({ type: 'resetMuted' }), toast('Feed preferences reset'))}>
            Reset
          </button>
        </Row>
        <Row title="Keyboard" text="Press / or Ctrl + K to search. Press ? while watching for player shortcuts.">
          <Link to="/" className="keycap keycap--paper keycap--sm">Home</Link>
        </Row>
      </section>
    </div>
  )
}
