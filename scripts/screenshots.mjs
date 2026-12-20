// Regenerates the README screenshots from a running NeuTube site, so they show REAL YouTube
// videos (needs a site that has a YouTube API key, e.g. your deployed site or `npm run dev`).
//
//   npm i -D playwright && npx playwright install chromium
//   node scripts/screenshots.mjs                       # uses https://devhamz-youtube.vercel.app
//   node scripts/screenshots.mjs http://localhost:5173 # or any other URL
//
// Output goes to docs/screenshots/ using the file names the README expects.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const BASE = (process.argv[2] || 'https://devhamz-youtube.vercel.app').replace(/\/+$/, '')
const OUT = new URL('../docs/screenshots/', import.meta.url).pathname
await mkdir(OUT, { recursive: true })

const today = new Date()
const day = (n) => new Date(today - n * 864e5).toISOString().slice(0, 10)
const activity = { days: { [day(0)]: 2400, [day(1)]: 5400, [day(3)]: 3100, [day(4)]: 1500, [day(6)]: 4200 }, channels: {}, total: 16600 }

async function newPage(browser, { mobile = false, night = false } = {}) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  })
  const page = await ctx.newPage()
  await page.addInitScript(
    ([n, act]) => {
      try {
        if (!localStorage.getItem('neotube:v1')) localStorage.setItem('neotube:v1', JSON.stringify({ theme: n ? 'night' : 'light', subsV2: true }))
        else if (n) localStorage.setItem('neotube:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('neotube:v1')), theme: 'night' }))
        localStorage.setItem('neotube:activity', JSON.stringify(act))
        sessionStorage.setItem('neotube:notice-dismissed', '1')
      } catch {}
    },
    [night, activity],
  )
  return page
}

async function settle(page, ms = 2500) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 4000))))))
  await page.waitForTimeout(ms)
}
const shot = async (page, name) => (await page.screenshot({ path: `${OUT}${name}.png` }), console.log('saved', name))

const browser = await chromium.launch()

// ── desktop ──
let page = await newPage(browser)
await page.goto(BASE + '/')
await settle(page)
await shot(page, 'home')
const firstVideo = await page.locator('a.vthumb').first().getAttribute('href')

await page.goto(BASE + firstVideo)
await settle(page, 4000)
await shot(page, 'watch')
const channelHref = await page.locator('a[href^="/channel/"]').first().getAttribute('href').catch(() => null)

for (const [name, path] of [['shorts', '/shorts'], ['trending', '/trending'], ['search', '/results?q=react%20tutorial'], ['library', '/library'], ['activity', '/activity'], ['settings', '/settings']]) {
  await page.goto(BASE + path)
  await settle(page)
  await shot(page, name)
}
if (channelHref) {
  await page.goto(BASE + channelHref)
  await settle(page)
  await shot(page, 'channel')
}
await page.context().close()

page = await newPage(browser, { night: true })
await page.goto(BASE + '/')
await settle(page)
await shot(page, 'night')
await page.context().close()

// ── phone shots, then one montage image ──
const phone = []
for (const [name, path] of [['home', '/'], ['watch', firstVideo], ['shorts', '/shorts'], ['channel', channelHref || '/'], ['library', '/library'], ['settings', '/settings']]) {
  const p = await newPage(browser, { mobile: true })
  await p.goto(BASE + path)
  await settle(p, name === 'watch' ? 4000 : 2500)
  phone.push((await p.screenshot()).toString('base64'))
  await p.context().close()
}
const html = `<body style="margin:0;background:#E8E1D0;display:flex;gap:28px;padding:36px;width:max-content">${phone
  .map((b) => `<img src="data:image/png;base64,${b}" style="width:300px;border:5px solid #0B0B10;border-radius:22px;box-shadow:8px 8px 0 #0B0B10">`)
  .join('')}</body>`
const m = await (await browser.newContext({ viewport: { width: 2000, height: 800 } })).newPage()
await m.setContent(html)
await m.waitForTimeout(500)
await m.locator('body').screenshot({ path: `${OUT}mobile.png` })
console.log('saved mobile')

await browser.close()
console.log('Done. Review docs/screenshots/ (and crop out anything private) before committing.')
