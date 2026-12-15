import { rngFrom, pick } from '../utils/random'

const NAMES = [
  'Amara O.', 'Tunde_Codes', 'Kwame Mensah', 'Zainab K.', 'Chidi', 'Fatima R.',
  'Dayo Ade', 'Ngozi', 'Samuel B.', 'Layla', 'Ife_Designs', 'Musa', 'Kemi A.',
  'Yusuf', 'Adaeze', 'Tobi', 'Hana', 'Emeka', 'Sade', 'Ibrahim',
]

const TEXTS = [
  'This is exactly what I needed today, thank you!',
  'Watching this from Lagos. The quality is unreal.',
  'Who is still watching in 2026?',
  'The editing on this is next level.',
  'Came for the vibes, stayed for the whole thing.',
  'Saved to my watch later list immediately.',
  "I've replayed the first minute like five times.",
  'Underrated channel. Subscribed!',
  'Can you do a part 2 please?',
  'My whole family watched this together.',
  'The intro alone deserves an award.',
  "Honestly the best video I've seen this month.",
  "Taking notes like it's school again.",
  'This made my entire day.',
  'The algorithm finally did something right.',
  'Pausing at 4:12 just to appreciate that.',
  'Quality content, as always.',
  'Please never stop making videos like this.',
  'Lowkey the comments are better than the video.',
  'Learned more here than in a whole semester.',
  'Sharing this with everyone I know.',
  'The sound design is so satisfying.',
  'Perfect background while I work.',
  'First time here, definitely not the last.',
]

// Deterministic comments for a video id.
export function seedComments(videoId) {
  const r = rngFrom('comments:' + videoId)
  const count = 6 + Math.floor(r() * 7)
  const used = new Set()
  const list = []
  for (let i = 0; i < count; i++) {
    let text = pick(r, TEXTS)
    let guard = 0
    while (used.has(text) && guard++ < 10) text = pick(r, TEXTS)
    used.add(text)
    list.push({
      id: `${videoId}-c${i}`,
      user: pick(r, NAMES),
      text,
      likes: Math.floor(Math.pow(r(), 3) * 9000),
      ago: Math.round((0.05 + r() * 40) * 100) / 100, // days
    })
  }
  return list
}
