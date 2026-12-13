// Each GitHub calendar week becomes a tower. Run node scripts/refresh-skyline.mjs
// to regenerate both versions from the profile's rolling year.
import assert from 'node:assert/strict'

const day = 86400000
const label = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
})

function readCalendar({ weeks, totalContributions }) {
  const days = weeks.flatMap(week => week.contributionDays)
  // GitHub can include a partial week or 53 complete Sunday-to-Saturday weeks.
  assert(days.length >= 365 && days.length <= 53 * 7, 'Expected a full year of contributions')
  const start = Date.parse(days[0].date)
  let sum = 0
  for (const [i, { date, contributionCount }] of days.entries()) {
    assert.equal(date, new Date(start + i * day).toISOString().slice(0, 10), 'Missing or duplicate date')
    assert(Number.isSafeInteger(contributionCount) && contributionCount >= 0, 'Invalid count')
    sum += contributionCount
  }
  assert.equal(sum, totalContributions, 'Contribution totals disagree')
  const towers = weeks.map(({ contributionDays }, i) => {
    assert(contributionDays.length > 0 && contributionDays.length <= 7, 'Invalid week')
    const first = Date.parse(contributionDays[0].date)
    const sunday = first - new Date(first).getUTCDay() * day
    assert(!i || first === sunday, 'Expected a Sunday week boundary')
    return {
      seed: sunday / day,
      lights: contributionDays.reduce((n, d) => n + d.contributionCount, 0),
    }
  })
  const period = label.format(start) + ' – ' + label.format(Date.parse(days.at(-1).date))
  return { towers, period, sum }
}

// Keep the same pattern of windows for a week as it moves across the skyline.
function generator(seed) {
  return limit => {
    seed = seed * 48271 % 2147483647
    return Math.floor(limit * seed / 2147483647)
  }
}
const repeat = (n, render) => Array.from({ length: n }, (_, i) => render(i)).join('')

function tower({ lights, seed }, i, towers) {
  const random = generator(seed)
  const height = Math.min(136, 34 + random(32) + Math.round(10 * Math.log2(lights + 1)))
  const colors = ['#172051', '#14183c', '#21204a', '#1d2052']
  const color = colors[random(colors.length)]
  const antenna = random(2)
  // Pack more cells into busy weeks without clipping any lights or covering the sky.
  const slots = Math.ceil(lights * 1.35)
  const columns = Math.max(3, Math.ceil(Math.sqrt(slots * 17 * 10 / (6 * (height - 12)))))
  const rows = Math.max(Math.floor((height - 12) / 10), Math.ceil(slots / columns))
  const cells = Array.from({ length: rows * columns }, (_, k) => k)
  const lamps = ['', '', '']
  for (let k = 0; k < lights; k++) {
    const j = random(cells.length)
    const cell = cells[j]
    cells[j] = cells.at(-1)
    cells.pop()
    const x = 1 + cell % columns * 6
    const y = 2 + Math.floor(cell / columns) * 10
    lamps[random(3)] += `<use xlink:href="#lit" x="${x}" y="${y}"/>`
  }
  const spacing = 1196 / towers.length
  const x = (2 + i * spacing).toFixed(2)
  const gridWidth = columns * 6
  const gridHeight = rows * 10
  return `<g transform="translate(${x} ${216 - height}) scale(${((spacing - 2) / 21).toFixed(4)} 1)">
    <title>Week ${i + 1} · ${lights} ${lights === 1 ? 'contribution' : 'contributions'}</title>
    <path fill="${color}" d="M0 0h21v${height}H0Z"/>
    <path stroke="#4c4886" stroke-width="1.5" fill="none" d="M.5 ${height}V0h20"/>
    ${antenna ? '<path fill="#21214f" d="M3 0v-7h6v-9h2v9h6v7Z"/>' : ''}
    <g transform="translate(2 5) scale(${(17 / gridWidth).toFixed(5)} ${((height - 12) / gridHeight).toFixed(5)})">
      <rect width="${gridWidth}" height="${gridHeight}" fill="url(#windows)"/>
      ${lamps.map((group, n) => group && `<g class="lamp${n}">${group}</g>`).join('')}
    </g>
  </g>\n`
}

export function renderSkyline(calendar) {
  const { towers, period, sum } = readCalendar(calendar)
  const random = generator(233)
  const animated = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="282" viewBox="0 0 1200 282" role="img" aria-labelledby="title desc">
<title id="title">Dhanushka’s GitHub calendar · ${period}</title>
<desc id="desc">From left to right, ${towers.length} weekly towers with ${sum} illuminated windows, one per contribution.</desc>
<defs>
 <clipPath id="frame"><rect width="1200" height="282" rx="22"/></clipPath>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#080c25"/><stop offset=".5" stop-color="#303580"/><stop offset=".78" stop-color="#ad6ac0"/><stop offset="1" stop-color="#25183f"/></linearGradient>
 <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#463c89"/><stop offset="1" stop-color="#0d112e"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#8fe4ff" stop-opacity=".86"/><stop offset="1" stop-color="#5882ef" stop-opacity="0"/></radialGradient>
 <radialGradient id="glow"><stop stop-color="#ffad72"/><stop offset="1" stop-color="#ff8646" stop-opacity="0"/></radialGradient>
 <pattern id="windows" x="1" y="2" width="6" height="10" patternUnits="userSpaceOnUse"><rect width="3.6" height="5.5" fill="#0c1336"/></pattern>
 <g id="lit"><circle cx="2" cy="3" r="8" fill="url(#glow)"/><rect width="3.6" height="5.5" fill="#ffe496"/></g>
 <style>
 .lamp0{animation:blink 3s ease-in-out infinite alternate}
 .lamp2{animation:blink 5s -2s ease-in-out infinite alternate}
 @keyframes blink{to{opacity:.55}}
 .water{animation:drift 4s infinite alternate ease-in-out}
 @keyframes drift{from{transform:translateX(-10px)}to{transform:translateX(10px);opacity:.35}}
 .air{animation:fly 34s infinite linear}
 @keyframes fly{from{transform:translateX(-200px)}to{transform:translateX(1340px)}}
 .car{animation:drive 14s -5s infinite linear}
 @keyframes drive{from{transform:translateX(1290px)}to{transform:translateX(-70px)}}
 @media(prefers-reduced-motion:reduce){*{animation:none!important}}
 </style>
</defs>
<g clip-path="url(#frame)">
 <rect width="1200" height="282" fill="url(#sky)"/>
 <g fill="#d3deff">${repeat(138,i=>`<circle cx="${random(1200)}" cy="${random(146)}" r="${[.7,1.1,1.5][i%3]}" opacity=".${3+random(7)}"/>`)}</g>
 <circle cx="805" cy="93" r="160" fill="url(#halo)"/>
 <circle cx="805" cy="93" r="47" fill="#cbf4ff"/>
 <g class="air"><path d="M0 61h120" stroke="#9cc0f0" opacity=".5"/><path fill="#e7eaff" d="M103 61l-5-6h4l6 4h6l-8-11h5l12 11h9l4 3-4 1h-28Z"/></g>
 <path d="M0 162L80 108 116 116 190 88 254 121 324 110 396 124 478 92 530 115 650 68 743 136 820 99 850 113 963 71 1030 117 1200 89V220H0Z" fill="#3a3670" opacity=".85"/>
 <path d="M0 190L70 132 180 151 256 110 300 138 376 145 519 105 689 137 777 111 820 138 933 112 1002 159 1104 106 1200 140V220H0Z" fill="#32285f"/>
 ${towers.map(tower).join('')}
 <rect y="216" width="1200" height="66" fill="url(#sea)"/>
 <g class="water">${repeat(160,i=>`<path d="M${random(1210)} ${218+random(62)}h${4+random(35)}" stroke="${i%3?'#7364ad':'#9883cc'}" stroke-width="2" opacity=".58"/>`)}</g>
 <g class="water" style="animation-delay:-3s">${repeat(56,i=>`<path d="M${[313,805,1067][i%3]+random(62)-41} ${218+random(62)}h${8+random(28)}" stroke="${i%3==1?'#bde8ff':'#ffb287'}" stroke-width="2"/>`)}</g>
 <path d="M0 216H1200" stroke="#0c1230" stroke-width="9"/>
 <path d="M0 212H1200" stroke="#8184d6" stroke-width="2"/>
 ${repeat(2,i=>`<g class="car" style="animation-delay:-${4+i*7}s"><path d="M0 211v-6h6l6-7h15l7 7h6v6Z" fill="#090c20"/><path d="M5 206L-53 211H5Z" fill="#c9faff" opacity=".62"/><circle cx="3" cy="207" r="2" fill="white"/><circle cx="38" cy="207" r="2" fill="#ff706d"/></g>`)}
 <g font-family="Arial,sans-serif" font-size="24" letter-spacing="1" font-weight="700" fill="#b6edff"><text x="32" y="39">${period}</text><text x="1168" y="39" text-anchor="end" fill="#ffe496">${sum.toLocaleString('en-US')} contributions</text></g>
</g></svg>\n`.replace(/ +$/gm, '')
  const still = animated.replace(/ <style>[\s\S]*?<\/style>\n/, '').replace(/ style="animation-delay:[^"]+"/g, '')
  return { animated, still }
}
