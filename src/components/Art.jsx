import { useMemo } from 'react'
import { rngFrom } from '../utils/random'

// [background, accent, dark, paper]
const PALETTES = [
  ['#B3171F', '#E3A400', '#0B0B10', '#FFF6E0'],
  ['#12388F', '#E3A400', '#0B0B10', '#FFF6E0'],
  ['#0F5A3A', '#E3A400', '#0B0B10', '#FFF6E0'],
  ['#E3A400', '#12388F', '#0B0B10', '#FFF6E0'],
  ['#0B0B10', '#B3171F', '#E3A400', '#FFF6E0'],
  ['#B3171F', '#12388F', '#0B0B10', '#FFF6E0'],
  ['#12388F', '#B3171F', '#E3A400', '#FFF6E0'],
  ['#0F5A3A', '#B3171F', '#0B0B10', '#FFF6E0'],
]

const PATTERNS = ['sun', 'stripes', 'dots', 'blocks', 'tri', 'rings']

function wrapTitle(title, maxChars, maxLines) {
  const words = title
    .replace(/&/g, 'AND')
    .replace(/[—–|:()[\]!?]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 9)
  const lines = []
  let cur = ''
  for (const w of words) {
    if (!cur) cur = w
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w
    else {
      lines.push(cur)
      cur = w
      if (lines.length === maxLines) break
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur)
  return lines.map((l) => l.toUpperCase())
}

function build(seed, title, W, H, withTitle) {
  const r = rngFrom(seed)
  const [bg, a, b, p] = PALETTES[Math.floor(r() * PALETTES.length)]
  const pattern = PATTERNS[Math.floor(r() * PATTERNS.length)]
  const u = Math.sqrt(W * H) / 240
  const sw = Math.max(3, 4 * u)
  const shapes = []

  if (pattern === 'sun') {
    const cx = W * (0.5 + r() * 0.3)
    const cy = H * 0.4
    const rad = Math.min(W, H) * 0.32
    shapes.push(<circle key="sun" cx={cx} cy={cy} r={rad} fill={a} stroke={b} strokeWidth={sw} />)
    for (let i = 0; i < 4; i++) {
      shapes.push(
        <rect key={'bar' + i} x={-10} y={H * 0.56 + i * H * 0.09} width={W + 20} height={H * (0.025 + i * 0.014)} fill={b} />,
      )
    }
  } else if (pattern === 'stripes') {
    const n = 14
    shapes.push(
      <g key="stripes" transform={`rotate(-20 ${W / 2} ${H / 2})`}>
        {Array.from({ length: n }, (_, i) => (
          <rect key={i} x={-W * 0.5 + i * (W / 8)} y={-H} width={W / 16} height={H * 3} fill={i % 2 ? a : b} />
        ))}
      </g>,
    )
    shapes.push(
      <circle key="c" cx={W * (0.3 + r() * 0.4)} cy={H * 0.35} r={Math.min(W, H) * 0.2} fill={p} stroke={b} strokeWidth={sw} />,
    )
  } else if (pattern === 'dots') {
    const gap = H / 7
    const rows = Math.ceil(H / gap) + 1
    const cols = Math.ceil(W / gap) + 1
    const dots = []
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        dots.push(<circle key={`${x}-${y}`} cx={x * gap + (y % 2 ? gap / 2 : 0)} cy={y * gap} r={gap * 0.22} fill={a} />)
      }
    }
    shapes.push(<g key="dots">{dots}</g>)
    shapes.push(
      <rect key="blk" x={W * (0.45 + r() * 0.2)} y={H * 0.08} width={W * 0.4} height={H * 0.4} rx={8 * u} fill={p} stroke={b} strokeWidth={sw} />,
    )
  } else if (pattern === 'blocks') {
    for (let i = 0; i < 3; i++) {
      const w = W * (0.28 + r() * 0.2)
      const h = H * (0.3 + r() * 0.25)
      const x = W * (0.05 + r() * 0.6)
      const y = H * (0.05 + r() * 0.4)
      shapes.push(<rect key={'s' + i} x={x + 7 * u} y={y + 7 * u} width={w} height={h} fill={b} />)
      shapes.push(<rect key={'b' + i} x={x} y={y} width={w} height={h} fill={i % 2 ? a : p} stroke={b} strokeWidth={sw} />)
    }
  } else if (pattern === 'tri') {
    for (let i = 0; i < 3; i++) {
      const x = W * (0.1 + r() * 0.7)
      const y = H * (0.5 + r() * 0.4)
      const s = Math.min(W, H) * (0.4 + r() * 0.35)
      shapes.push(
        <polygon
          key={i}
          points={`${x},${y - s} ${x + s * 0.8},${y} ${x - s * 0.8},${y}`}
          fill={i % 2 ? a : p}
          stroke={b}
          strokeWidth={sw}
          strokeLinejoin="round"
        />,
      )
    }
  } else {
    const cx = W * (0.7 + r() * 0.2)
    const cy = H * 0.3
    for (let i = 5; i >= 1; i--) {
      shapes.push(
        <circle key={i} cx={cx} cy={cy} r={i * H * 0.17} fill={i % 2 ? a : bg} stroke={b} strokeWidth={sw} />,
      )
    }
  }

  let lines = []
  let fs = 0
  if (withTitle && title) {
    const wide = W >= H
    lines = wrapTitle(title, wide ? 10 : 7, 3)
    const maxLen = Math.max(...lines.map((l) => l.length), 1)
    fs = Math.min(Math.min(H * 0.24, W * 0.2), (W - 28 * u) / (maxLen * 0.62))
  }

  return { bg, a, b, p, shapes, lines, fs, u }
}

export default function Art({ seed, title, W = 320, H = 180, withTitle = true, className }) {
  const d = useMemo(() => build(seed, title, W, H, withTitle), [seed, title, W, H, withTitle])
  const x = 14 * d.u
  const baseY = H - 14 * d.u
  const lh = d.fs * 1.02

  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={title || 'Artwork'}
    >
      <rect width={W} height={H} fill={d.bg} />
      {d.shapes}
      {d.lines.map((line, i) => {
        const y = baseY - (d.lines.length - 1 - i) * lh
        const common = {
          x,
          y,
          fontSize: d.fs,
          fontFamily: "'Space Grotesk','Arial Black',system-ui,sans-serif",
          fontWeight: 800,
          strokeLinejoin: 'round',
        }
        return (
          <g key={i}>
            <text {...common} x={x + 3 * d.u} y={y + 3 * d.u} fill={d.b} stroke={d.b} strokeWidth={d.fs * 0.2}>
              {line}
            </text>
            <text {...common} fill={i === d.lines.length - 1 ? d.a : d.p} stroke={d.b} strokeWidth={d.fs * 0.2} paintOrder="stroke">
              {line}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
