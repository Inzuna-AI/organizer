// Erzeugt das App-Logo „Haus mit Haken“ (Glas-Look, Türkis) in allen Größen.
// Aufruf: npm run icons (nur auf dem Mac: PNGs entstehen mit den Bordmitteln qlmanage und sips)
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

const LIGHT = '#3fd6c2'
const MAIN = '#0f8a7f'
const DARK = '#064540'
const GLOW = '#a7fff0'

/** Vieleck mit runden Ecken: [x, y, Radius] */
function roundedPath(points) {
  const f = (n) => +n.toFixed(1)
  return (
    points
      .map(([x, y, r], i) => {
        const toward = ([qx, qy]) => {
          const len = Math.hypot(qx - x, qy - y)
          const k = Math.min(r, len / 2) / len
          return `${f(x + (qx - x) * k)} ${f(y + (qy - y) * k)}`
        }
        const from = toward(points.at(i - 1))
        const to = toward(points[(i + 1) % points.length])
        return `${i ? 'L' : 'M'}${from}Q${x} ${y} ${to}`
      })
      .join('') + 'Z'
  )
}

const HOUSE = roundedPath([
  [256, 88, 46],
  [420, 234, 38],
  [420, 420, 58],
  [92, 420, 58],
  [92, 234, 38],
])
const CHECK = 'M186 292L238 344L332 240'

const BACKGROUND = `<rect width="512" height="512" fill="url(#bg)"/><circle cx="120" cy="70" r="230" fill="url(#glow)"/>
<path d="M0 300C130 210 230 400 512 220V512H0Z" fill="${LIGHT}" opacity=".38"/><path d="M0 390C170 300 300 470 512 330V512H0Z" fill="${DARK}" opacity=".45"/>`

/**
 * Das Logo als SVG. `scale` = Größe des Hauses (kleiner für die sichere Zone von Android),
 * `rounded` = eigene runde Ecken mit Lichtkante (nur Favicon; Handys runden selbst ab).
 */
function logo({ scale = 1, rounded = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${LIGHT}"/><stop offset=".5" stop-color="${MAIN}"/><stop offset="1" stop-color="${DARK}"/></linearGradient>
<radialGradient id="glow"><stop stop-color="${GLOW}" stop-opacity=".75"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient>
<linearGradient id="glass" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#fff" stop-opacity=".72"/><stop offset=".5" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity=".42"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></linearGradient>
<filter id="blur" filterUnits="userSpaceOnUse" x="-80" y="-80" width="672" height="672"><feGaussianBlur stdDeviation="16"/></filter>
<clipPath id="house"><path d="${HOUSE}"/></clipPath>
<clipPath id="frame"><rect width="512" height="512" rx="${rounded ? 116 : 0}"/></clipPath>
</defs>
<g clip-path="url(#frame)">
${BACKGROUND}
<g transform="translate(256 256) scale(${scale}) translate(-256 -254)">
<path d="${HOUSE}" fill="${DARK}" opacity=".5" filter="url(#blur)" transform="translate(0 16)"/>
<g clip-path="url(#house)"><g filter="url(#blur)" transform="translate(-26 -26) scale(1.1)">${BACKGROUND}</g><path d="${HOUSE}" fill="url(#glass)"/><path d="${HOUSE}" fill="none" stroke="url(#rim)" stroke-width="13"/></g>
<g fill="none" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"><path d="${CHECK}" stroke="${DARK}" stroke-opacity=".35" transform="translate(0 8)" filter="url(#blur)"/><path d="${CHECK}" stroke="#fff"/></g>
</g>${rounded ? '\n<rect x="3" y="3" width="506" height="506" rx="113" fill="none" stroke="url(#rim)" stroke-width="6" opacity=".7"/>' : ''}
</g>
</svg>
`
}

// ---------- Statusleisten-Symbol: weiße Form auf transparentem Grund, ohne Bordmittel gezeichnet ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

/** Abstand des Punkts von der Strecke a–b */
function distance(x, y, [ax, ay], [bx, by]) {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
}

/** Haus mit ausgespartem Haken, Koordinaten 0..1 */
function inBadge(x, y) {
  const roof = y >= 0.08 && y <= 0.46 && Math.abs(x - 0.5) <= ((y - 0.08) / 0.38) * 0.46
  const body = x >= 0.12 && x <= 0.88 && y >= 0.42 && y <= 0.92
  const check = Math.min(distance(x, y, [0.31, 0.6], [0.45, 0.74]), distance(x, y, [0.45, 0.74], [0.7, 0.45])) <= 0.065
  return (roof || body) && !check
}

function badgeIcon(size) {
  const ss = 4 // Supersampling für glatte Kanten
  const raw = Buffer.alloc((size * 4 + 1) * size)
  let o = 0
  for (let py = 0; py < size; py++) {
    raw[o++] = 0
    for (let px = 0; px < size; px++) {
      let hits = 0
      for (let i = 0; i < ss; i++) {
        for (let j = 0; j < ss; j++) {
          if (inBadge((px + (i + 0.5) / ss) / size, (py + (j + 0.5) / ss) / size)) hits++
        }
      }
      raw[o++] = 255
      raw[o++] = 255
      raw[o++] = 255
      raw[o++] = Math.round((255 * hits) / (ss * ss))
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // Bittiefe
  ihdr[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------- Ausgabe ----------

const tmp = mkdtempSync(join(tmpdir(), 'organizer-icons-'))

/** SVG groß rendern und auf die gewünschten Größen verkleinern */
function render(name, svg, sizes) {
  const file = join(tmp, `${name}.svg`)
  writeFileSync(file, svg)
  execFileSync('qlmanage', ['-t', '-s', '1024', '-o', tmp, file], { stdio: 'ignore' })
  for (const [target, size] of sizes) {
    execFileSync('sips', ['-z', String(size), String(size), `${file}.png`, '--out', `public/icons/${target}`], { stdio: 'ignore' })
  }
}

mkdirSync('public/icons', { recursive: true })
try {
  // Neue Dateinamen bei einem neuen Logo: Android übernimmt es sonst nicht
  render('voll', logo(), [
    ['logo-glas-192.png', 192],
    ['logo-glas-512.png', 512],
    ['logo-glas-apple-180.png', 180],
  ])
  render('maskable', logo({ scale: 0.84 }), [['logo-glas-maskable-512.png', 512]])
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
writeFileSync('public/favicon.svg', logo({ scale: 1.12, rounded: true }))
writeFileSync('public/icons/badge-96.png', badgeIcon(96))
console.log('Logo erzeugt in public/icons/ und public/favicon.svg')
