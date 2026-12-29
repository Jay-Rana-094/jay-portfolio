import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WINDOWS, PLACEMENT, clamp01, smoothstep, landedAmount } from '../src/placement.js'
import { projects } from '../src/data.js'

// The arm choreography is hard-coded for exactly five projects; these
// tests pin the placement math so a window edit can't silently break
// the pick-carry-place sequence.

test('exactly five projects with unique slugs', () => {
  assert.equal(projects.length, 5)
  assert.equal(new Set(projects.map((p) => p.slug)).size, 5)
  for (const p of projects) {
    assert.ok(p.icon, `${p.name} missing icon`)
    assert.ok(p.category, `${p.name} missing category`)
  }
})

test('rack windows are ordered, contiguous, inside 0..1', () => {
  assert.equal(WINDOWS[0], null) // InterviewAce is held, not racked
  let prevEnd = 0.19
  for (let i = 1; i <= 4; i++) {
    const [w0, w1] = WINDOWS[i]
    assert.ok(w0 >= prevEnd - 1e-9, `window ${i} starts before previous ends`)
    assert.ok(w1 > w0 && w1 <= 1, `window ${i} invalid`)
    prevEnd = w1
  }
})

test('placement start < release < placed, placed strictly increasing', () => {
  let prevPlaced = 0
  for (const [i, p] of PLACEMENT.entries()) {
    assert.ok(p.start < p.release && p.release < p.placed, `card ${i} ordering`)
    assert.ok(p.placed > prevPlaced, `card ${i} placed not increasing`)
    prevPlaced = p.placed
  }
})

test('landedAmount: 0 before start, 1 at placed, monotonic in progress', () => {
  for (let i = 0; i < 5; i++) {
    const { start, placed } = PLACEMENT[i]
    assert.equal(landedAmount(i, 0), 0)
    assert.equal(landedAmount(i, start), 0)
    assert.equal(landedAmount(i, placed), 1)
    assert.equal(landedAmount(i, 1), 1)
    let prev = 0
    for (let p = 0; p <= 1.0001; p += 0.01) {
      const v = landedAmount(i, p)
      assert.ok(v >= prev - 1e-9, `card ${i} not monotonic at p=${p.toFixed(2)}`)
      assert.ok(v >= 0 && v <= 1)
      prev = v
    }
  }
})

test('clamp01 / smoothstep bounds and endpoints', () => {
  assert.equal(clamp01(-1), 0)
  assert.equal(clamp01(2), 1)
  assert.equal(smoothstep(0), 0)
  assert.equal(smoothstep(1), 1)
  assert.equal(smoothstep(0.5), 0.5)
  assert.equal(smoothstep(-3), 0)
  assert.equal(smoothstep(3), 1)
})
