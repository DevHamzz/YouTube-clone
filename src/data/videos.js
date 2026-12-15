import { hash } from '../utils/random'
import { channelMap } from './channels'

// Open-licence demo clips (Blender Foundation / Google sample bucket) used as stand-in streams.
const BASE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/'
const SAMPLES = [
  'BigBuckBunny.mp4',
  'ElephantsDream.mp4',
  'Sintel.mp4',
  'TearsOfSteel.mp4',
  'ForBiggerBlazes.mp4',
  'ForBiggerJoyrides.mp4',
  'ForBiggerFun.mp4',
  'ForBiggerEscapes.mp4',
].map((f) => BASE + f)

// [id, title, channel, views, daysAgo, durationSec, tags, options]
const rows = [
  // --- The original 12 videos from the first version of this project ---
  ['v01', 'Learn HTML in 1 Hour', 'codeme', 1_200_000, 2, 3640, ['Coding', 'Tutorial']],
  ['v02', 'CSS Flexbox Full Guide', 'cssmaster', 850_000, 7, 2410, ['Coding', 'Tutorial']],
  ['v03', 'JavaScript for Beginners', 'jsworld', 3_400_000, 90, 5880, ['Coding', 'Tutorial']],
  ['v04', 'Build a YouTube Clone', 'devprojects', 500_000, 5, 4520, ['Coding', 'Project']],
  ['v05', 'Responsive Web Design Tips', 'webdesignhub', 220_000, 14, 1135, ['Coding', 'Design']],
  ['v06', 'Dark Mode UI Design', 'uidesigner', 980_000, 120, 1620, ['Coding', 'Design']],
  ['v07', 'Git & GitHub for Beginners', 'opensourcer', 1_800_000, 180, 2975, ['Coding', 'Tutorial']],
  ['v08', 'React JS Crash Course', 'reactdev', 4_100_000, 365, 4200, ['Coding', 'Tutorial']],
  ['v09', 'Cyber Security Crash Course', 'devhamz', 10_100_000, 4015, 4000, ['Coding', 'Tutorial']],
  ['v10', 'SQL Crash Course', 'hamraz', 156_100_000, 335, 3300, ['Coding', 'Tutorial']],
  ['v11', 'jQuery Crash Course', 'devhamz', 77_100_000, 147, 2700, ['Coding', 'Tutorial']],
  ['v12', 'Bootstrap Crash Course', 'saghedev', 88_800_000, 1825, 3100, ['Coding', 'Tutorial']],

  // --- Korean dramas ---
  ['v13', 'Seoul Midnight Café — Episode 1 (Eng Sub)', 'seoulscreen', 12_400_000, 21, 3520, ['Korean dramas', 'Romance']],
  ['v14', 'Seoul Midnight Café — Episode 2 (Eng Sub)', 'seoulscreen', 9_800_000, 14, 3480, ['Korean dramas', 'Romance']],
  ['v15', 'The Last Hanbok Tailor | Full Episode', 'seoulscreen', 7_100_000, 40, 3600, ['Korean dramas', 'Historical']],

  // --- Chinese television dramas ---
  ['v16', 'Jade Palace Intrigue — Episode 12 (Eng Sub)', 'jadelantern', 6_300_000, 9, 2760, ['Chinese television dramas', 'Historical']],
  ['v17', 'Moonlit Emperor | Full Series Recap', 'jadelantern', 3_900_000, 33, 2100, ['Chinese television dramas', 'Historical']],
  ['v18', 'The Silk Road Healer — Episode 5', 'jadelantern', 2_200_000, 60, 2640, ['Chinese television dramas', 'Adventure']],

  // --- Martial arts movies ---
  ['v19', 'Iron Palm Temple — Full Martial Arts Movie', 'ironpalm', 14_200_000, 75, 5700, ['Martial Arts Movies', 'Action']],
  ['v20', 'Dragon Fist Rising | Kung Fu Classic', 'ironpalm', 8_800_000, 200, 5400, ['Martial Arts Movies', 'Action']],
  ['v21', 'Ten Masters Tournament — The Final Fight', 'ironpalm', 5_400_000, 12, 1260, ['Martial Arts Movies', 'Action']],

  // --- Podcasts ---
  ['v22', 'Why We Procrastinate (And How to Stop) — Ep. 214', 'nightshift', 1_100_000, 6, 4980, ['Podcasts', 'Self improvement']],
  ['v23', 'Building a Startup in Lagos With Zero Funding', 'nightshift', 780_000, 18, 5400, ['Podcasts', 'Business']],
  ['v24', 'The Psychology of Money and Habits', 'nightshift', 2_300_000, 95, 3900, ['Podcasts', 'Self improvement']],

  // --- Nollywood ---
  ['v25', 'Lagos Heist — Full Nollywood Movie (Part 1)', 'lagosreel', 9_200_000, 30, 6300, ['Nollywood', 'Movies']],
  ['v26', 'My Village Wedding | Latest Nollywood Movie', 'lagosreel', 5_100_000, 11, 5820, ['Nollywood', 'Movies']],
  ['v27', 'The Okada Chronicles — Full Movie', 'lagosreel', 3_300_000, 150, 5640, ['Nollywood', 'Movies']],

  // --- News ---
  ['v28', 'Evening Brief: Top Stories Across Africa', 'dailydispatch', 640_000, 0.2, 1500, ['News']],
  ['v29', "Markets Today: Naira, Oil and What's Next", 'dailydispatch', 410_000, 1, 960, ['News', 'Business']],
  ['v30', 'Tech Weekly: AI Startups Rising in Nairobi and Lagos', 'dailydispatch', 380_000, 3, 1380, ['News', 'Coding']],

  // --- Mixes & Music ---
  ['v31', 'Sunday Chill Mix — Smooth Afro Soul (2 Hours)', 'vinylvault', 4_600_000, 45, 7200, ['Mixes', 'Music']],
  ['v32', 'Late Night Lo-Fi Beats to Code To', 'vinylvault', 21_000_000, 300, 10800, ['Mixes', 'Music', 'Coding']],
  ['v33', 'Afro Pulse Live Session — Studio Sessions Vol. 3', 'afrobeatsnow', 6_800_000, 22, 2820, ['Music']],
  ['v34', 'Highlife Revival | Official Visualizer', 'afrobeatsnow', 2_100_000, 8, 240, ['Music']],
  ['v35', 'Top 50 Afro Hits Mix 2026', 'vinylvault', 11_000_000, 70, 9000, ['Mixes', 'Music']],

  // --- Film criticisms ---
  ['v36', 'Why Every Heist Movie Copies the Same Trick — Film Analysis', 'reelcritic', 720_000, 20, 1860, ['Film criticisms']],
  ["v37", "Nollywood's Golden Age, Explained", 'reelcritic', 1_400_000, 55, 2280, ['Film criticisms', 'Nollywood']],
  ['v38', "Ranking Kung Fu Villains: A Critic's Take", 'reelcritic', 460_000, 16, 1740, ['Film criticisms', 'Martial Arts Movies']],

  // --- Live ---
  ['v39', 'LIVE: Lagos Street Food Night Market Walk', 'livewire', 32_000, 0, 0, ['Live'], { live: true }],
  ['v40', 'LIVE 24/7: Chill Radio — Lo-Fi and Study Beats', 'livewire', 18_000, 0, 0, ['Live', 'Music'], { live: true }],
  ['v41', 'LIVE: Friday Prayers From the Central Mosque', 'masjidlessons', 54_000, 0, 0, ['Live', 'Sheikh'], { live: true }],

  // --- Dua ---
  ['v42', 'Morning Adhkar and Dua for Peace — 30 Minutes', 'noorreminders', 8_200_000, 25, 1800, ['Dua']],
  ['v43', 'Beautiful Dua for Forgiveness and Relief', 'noorreminders', 5_500_000, 100, 1260, ['Dua']],
  ['v44', 'Evening Adhkar | Calm Recitation', 'noorreminders', 3_800_000, 60, 1500, ['Dua']],

  // --- Sheikh ---
  ['v45', 'Weekly Lesson: Patience (Sabr) in Hardship', 'masjidlessons', 1_600_000, 10, 2700, ['Sheikh']],
  ['v46', 'Friday Khutbah: The Etiquette of Brotherhood', 'masjidlessons', 2_200_000, 17, 1980, ['Sheikh']],
  ['v47', 'Q&A With the Sheikh: Balancing Work and Worship', 'masjidlessons', 900_000, 27, 3300, ['Sheikh']],

  // --- Sketch comedy ---
  ['v48', 'When Your Landlord Sends a Voice Note | Comedy Skit', 'skitfactory', 5_700_000, 5, 540, ['Sketch Comedy']],
  ['v49', 'NEPA Took the Light Again | Funny Skit', 'skitfactory', 3_200_000, 13, 480, ['Sketch Comedy']],
  ['v50', 'Detty December Plans vs Reality | Skit', 'skitfactory', 4_400_000, 3, 510, ['Sketch Comedy']],
  ['v51', 'The Interview From Hell — Office Comedy', 'skitfactory', 1_900_000, 36, 720, ['Sketch Comedy']],
]

const BLURBS = {
  Coding: 'A practical walkthrough with real examples you can follow along with. Pause, code, repeat.',
  'Korean dramas': 'Another chapter of the story. Grab some snacks and settle in for the full episode.',
  'Chinese television dramas': 'Court secrets, rivalries and slow-burn romance, with English subtitles throughout.',
  'Martial Arts Movies': 'Fast, fearless fight choreography from start to finish. Best watched loud.',
  Podcasts: 'A long conversation worth your full attention. Timestamps are listed below.',
  Nollywood: 'Drama, laughter and suspense in a full-length movie made for the big screen.',
  News: 'The stories that matter today, reported clearly and without the noise.',
  Mixes: 'Press play and let it run. Perfect for work, study or a slow evening.',
  Music: 'New sounds, fresh energy and a performance you will want on repeat.',
  'Film criticisms': 'A close look at what makes these films work, and where they stumble.',
  Live: 'Streaming live right now. Join the chat and say hello.',
  Dua: 'A calm, reflective recitation to begin or end your day with peace.',
  Sheikh: 'A thoughtful lesson with practical guidance for daily life.',
  'Sketch Comedy': 'Everyday life, exaggerated. Watch with someone and try not to laugh.',
}

function describe(title, channel, tags, live) {
  const blurb = BLURBS[tags[0]] || BLURBS.Coding
  const chapters = live
    ? ''
    : '\n\nChapters:\n0:00 Intro\n1:12 Getting started\n4:40 The main part\n8:05 Wrap-up'
  const hashtags = tags.map((t) => '#' + t.replace(/\s+/g, '')).join(' ')
  return `${title}\n\n${blurb}${chapters}\n\nSubscribe to ${channel.name} so you never miss an upload.\n\n${hashtags}`
}

export const videos = rows.map(([id, title, channel, views, days, duration, tags, opts = {}]) => {
  const ch = channelMap[channel]
  const live = !!opts.live
  return {
    id,
    title,
    channel,
    views,
    days,
    duration,
    tags,
    live,
    src: SAMPLES[hash(id) % SAMPLES.length],
    description: describe(title, ch, tags, live),
  }
})

export const videoMap = Object.fromEntries(videos.map((v) => [v.id, v]))
