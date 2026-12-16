// Timestamp helpers: video chapters come from the description, exactly like YouTube
// (a list of "0:00 Intro" style lines that starts at 0:00, with 3+ entries).
const TS = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}'
const LEAD = new RegExp(`^[\\s\\-–—•*>(\\[]*(${TS})[\\s\\-–—:)\\]|.]*(.+)$`)
const TRAIL = new RegExp(`^(.+?)[\\s\\-–—:(\\[|]+(${TS})[\\s)\\]]*$`)

export const toSeconds = (s) => s.split(':').reduce((a, p) => a * 60 + Number(p), 0)

// Every line in the description that carries a timestamp, in order.
export function parseTimestamps(description = '') {
  const out = []
  for (const raw of String(description).split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    let m = LEAD.exec(line)
    if (m) out.push({ t: toSeconds(m[1]), label: m[2].trim() })
    else if ((m = TRAIL.exec(line))) out.push({ t: toSeconds(m[2]), label: m[1].trim() })
  }
  return out
}

export function parseChapters(description = '', duration = 0) {
  const all = parseTimestamps(description)
  // keep the ascending run that starts at the beginning
  const run = []
  for (const c of all) {
    if (run.length && c.t <= run[run.length - 1].t) continue
    if (duration && c.t > duration) continue
    run.push(c)
  }
  return run.length >= 3 && run[0].t <= 5 ? run : []
}

// Which chapter is playing at `time`?
export const chapterAt = (chapters, time) => {
  let idx = 0
  chapters.forEach((c, i) => time >= c.t && (idx = i))
  return idx
}
