// [id, title, channel, likes, comments]
const rows = [
  ['s1', '3 CSS tricks in 30 seconds', 'cssmaster', 128_000, 1_200],
  ['s2', 'Detty December in one minute', 'skitfactory', 842_000, 9_800],
  ['s3', 'Jollof rice rules, settled', 'lagosreel', 312_000, 4_100],
  ['s4', 'One-line JavaScript flex', 'jsworld', 98_000, 760],
  ['s5', 'Kung fu stance in 20 seconds', 'ironpalm', 205_000, 1_900],
  ['s6', 'Lo-fi loop to focus', 'vinylvault', 77_000, 420],
  ['s7', 'Seoul café aesthetic', 'seoulscreen', 530_000, 5_300],
  ['s8', 'Morning dua reminder', 'noorreminders', 410_000, 2_700],
  ['s9', 'Git undo, explained fast', 'opensourcer', 156_000, 1_050],
  ['s10', 'Afro Pulse backstage', 'afrobeatsnow', 690_000, 7_200],
]

export const shorts = rows.map(([id, title, channel, likes, comments]) => ({
  id,
  title,
  channel,
  likes,
  comments,
}))
