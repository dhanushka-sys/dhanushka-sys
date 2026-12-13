import test from 'node:test'
import assert from 'node:assert/strict'
import { renderSkyline } from './skyline.mjs'

function calendar(counts = {}, length = 366) {
  const weeks = []
  let totalContributions = 0
  for (let i = 0; i < length; i++) {
    const date = new Date(Date.UTC(2023, 11, 30 + i))
    if (i === 0 || date.getUTCDay() === 0) weeks.push({ contributionDays: [] })
    const contributionCount = counts[i] ?? 0
    totalContributions += contributionCount
    weeks.at(-1).contributionDays.push({ date: date.toISOString().slice(0, 10), contributionCount })
  }
  return { weeks, totalContributions }
}

test('one window per contribution in each week, even with partial weeks and a leap day', () => {
  const data = calendar({ 0: 1, 1: 500, 7: 73, 8: 3, 365: 8, 366: 4 }, 367)
  const { animated, still } = renderSkyline(data)
  for (const svg of [animated, still]) {
    const buildings = svg.split('<title>Week ').slice(1)
    assert.equal(buildings.length, 54)
    const counts = buildings.map(tower => tower.match(/xlink:href="#lit"/g)?.length ?? 0)
    assert.deepEqual(counts, [1, 573, 3, ...Array(50).fill(0), 12])
    assert.match(svg, /30 Dec 2023 – 30 Dec 2024/)
    assert.match(svg, /589 contributions/)
    assert.doesNotMatch(svg, /NaN|Infinity/)
  }
  assert.match(animated, /@keyframes/)
  assert.doesNotMatch(still, /animation|@keyframes/)
})

test('a calendar with 53 complete weeks includes the last Saturday', () => {
  const data = calendar({ 371: 5 }, 372)
  data.weeks.shift() // Drop the leading Saturday.
  const { animated } = renderSkyline(data)
  assert.match(animated, /Week 53 · 5 contributions/)
  assert.match(animated, /31 Dec 2023 – 4 Jan 2025/)
})

test('an inactive year has no fake windows', () => {
  const { animated } = renderSkyline(calendar({}, 365))
  assert.doesNotMatch(animated, /xlink:href="#lit"/)
})

test('identical calendar data renders identical files', () => {
  const data = calendar({ 7: 2500, 19: 15 })
  const { animated, still } = renderSkyline(data)
  const again = renderSkyline(data)
  assert.ok(again.animated === animated && again.still === still)
})

test('reject partial or inconsistent responses before publishing', () => {
  assert.throws(() => renderSkyline(calendar({}, 364)), /full year/)
  assert.throws(() => renderSkyline(calendar({ 1: -1 })), /Invalid count/)
  assert.throws(() => renderSkyline(calendar({ 1: 1.2 })), /Invalid count/)
  assert.throws(() => renderSkyline({ ...calendar(), totalContributions: 1 }), /totals disagree/)
  const duplicate = calendar()
  duplicate.weeks[2].contributionDays[1].date = duplicate.weeks[2].contributionDays[0].date
  assert.throws(() => renderSkyline(duplicate), /duplicate date/)
})
