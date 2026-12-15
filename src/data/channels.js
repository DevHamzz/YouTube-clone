// All channels are fictional. Colours come from the project palette.
const RED = '#B3171F'
const YELLOW = '#E3A400'
const BLUE = '#12388F'
const GREEN = '#0F5A3A'
const BLACK = '#1B1B24'

const raw = [
  ['codeme', 'Code With Me', 2_400_000, BLUE, true, 2016, 'Friendly, practical web development tutorials for absolute beginners.'],
  ['cssmaster', 'CSSMaster', 910_000, RED, false, 2018, 'Layouts, animation and everything CSS. Pixel-perfect and pain-free.'],
  ['jsworld', 'JS World', 3_100_000, YELLOW, true, 2015, 'JavaScript from zero to hero, one concept at a time.'],
  ['devprojects', 'DevProjects', 640_000, GREEN, false, 2019, 'Build real projects from scratch and ship them.'],
  ['webdesignhub', 'WebDesignHub', 280_000, BLUE, false, 2020, 'Responsive design, UX tips and honest critiques.'],
  ['uidesigner', 'UIDesigner', 1_100_000, RED, false, 2017, 'Interface design, colour theory and design systems.'],
  ['opensourcer', 'OpenSourcer', 2_000_000, GREEN, true, 2014, 'Git, GitHub and the culture of open source.'],
  ['reactdev', 'ReactDev', 4_300_000, BLUE, true, 2016, 'Modern React, hooks, performance and architecture.'],
  ['devhamz', 'DevHamz', 1_500_000, YELLOW, true, 2013, 'Crash courses that get you productive fast.'],
  ['hamraz', 'Hamraz', 420_000, RED, false, 2021, 'Databases and backend basics made simple.'],
  ['saghedev', 'Saghedev', 310_000, GREEN, false, 2020, 'Frameworks, libraries and quick wins for front-end devs.'],
  ['seoulscreen', 'Seoul Screen Club', 5_200_000, RED, true, 2017, 'Subtitled Korean drama episodes, recaps and watch parties.'],
  ['jadelantern', 'Jade Lantern TV', 3_800_000, GREEN, true, 2016, 'Chinese period and modern television dramas with English subtitles.'],
  ['ironpalm', 'Iron Palm Cinema', 2_700_000, BLACK, false, 2015, 'Classic and modern martial arts films, restored and remastered.'],
  ['lagosreel', 'Lagos Reel House', 6_100_000, GREEN, true, 2014, 'Full-length Nollywood movies, series and behind the scenes.'],
  ['nightshift', 'The Night Shift Podcast', 1_900_000, BLUE, false, 2019, 'Long-form conversations about work, money and the mind.'],
  ['dailydispatch', 'Daily Dispatch Africa', 4_400_000, RED, true, 2012, 'Headlines, markets and analysis from across the continent.'],
  ['vinylvault', 'Vinyl Vault Mixes', 2_200_000, YELLOW, false, 2018, 'Hours-long mixes for studying, working and winding down.'],
  ['afrobeatsnow', 'Afro Pulse', 7_500_000, RED, true, 2016, 'Afrobeats, highlife and amapiano — live sessions and visualizers.'],
  ['reelcritic', 'The Reel Critic', 860_000, BLACK, false, 2019, 'Film analysis, essays and thoughtful rankings.'],
  ['livewire', 'LiveWire Arena', 1_300_000, BLUE, false, 2020, 'Live streams from markets, studios and the street.'],
  ['noorreminders', 'Noor Reminders', 2_900_000, GREEN, true, 2017, 'Calm recitations, adhkar and duas for every part of the day.'],
  ['masjidlessons', 'Masjid Lessons', 1_700_000, BLUE, false, 2018, 'Weekly lessons, khutbahs and Q&A sessions.'],
  ['skitfactory', 'Skit Factory 9ja', 3_300_000, YELLOW, true, 2018, 'Everyday life in Nigeria, turned into sketch comedy.'],
]

export const channels = raw.map(([id, name, subs, color, verified, joined, about]) => ({
  id,
  name,
  handle: '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
  subs,
  color,
  verified,
  joined,
  about,
}))

export const channelMap = Object.fromEntries(channels.map((c) => [c.id, c]))
