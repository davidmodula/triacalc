import { describe, it, expect } from 'vitest'
import {
  solveRightTriangle,
  solveGeneralTriangle,
  solveElevationTarget,
  solveElevationSlope,
} from '../src/utils/geometry'
import { parseField, formatField } from '../src/utils/fields'

const N = NaN
const right = (o) => solveRightTriangle({ a: N, b: N, c: N, A: N, B: N, ...o })
const gen = (o) => solveGeneralTriangle({ a: N, b: N, c: N, A: N, B: N, C: N, ...o })

describe('triangle rectangle', () => {
  it('3-4-5', () => {
    const s = right({ a: 3, b: 4 }).solutions[0]
    expect(s.c).toBeCloseTo(5)
    expect(s.A).toBeCloseTo(36.8699, 3)
    expect(s.area).toBeCloseTo(6)
    expect(s.heightToC).toBeCloseTo(2.4)
  })
  it.each([
    [{ a: 3, c: 5 }],
    [{ b: 4, c: 5 }],
    [{ a: 3, A: 36.86989764584402 }],
    [{ b: 4, A: 36.86989764584402 }],
    [{ c: 5, B: 53.13010235415598 }],
  ])('toutes les combinaisons donnent 3-4-5 (%o)', (o) => {
    const s = right(o).solutions[0]
    expect(s.a).toBeCloseTo(3, 9)
    expect(s.b).toBeCloseTo(4, 9)
    expect(s.c).toBeCloseTo(5, 9)
  })
  it('pente 0,5 % sur 10 m', () => {
    const A = (Math.atan(0.005) * 180) / Math.PI
    const s = right({ b: 10, A }).solutions[0]
    expect(s.a).toBeCloseTo(0.05, 12)
  })
  it('89°', () => {
    const s = right({ b: 1, A: 89 }).solutions[0]
    expect(s.a).toBeCloseTo(Math.tan((89 * Math.PI) / 180), 9)
  })
  it('hypoténuse trop courte', () => expect(right({ a: 5, c: 5 }).error).toBeTruthy())
  it('angle seul', () => {
    const s = right({ A: 30 }).solutions[0]
    expect(s.angleOnly).toBe(true)
    expect(s.B).toBe(60)
  })
  it('3 valeurs refusées', () => expect(right({ a: 3, b: 4, c: 5 }).error).toBeTruthy())
})

describe('triangle quelconque', () => {
  const close = (s, e) => {
    for (const k of ['a', 'b', 'c', 'A', 'B', 'C']) expect(s[k]).toBeCloseTo(e[k], 6)
  }
  // Triangle de référence : a=7, b=8, c=9
  const ref = (() => {
    const s = gen({ a: 7, b: 8, c: 9 }).solutions[0]
    return s
  })()
  it('CCC : somme des angles = 180', () => {
    expect(ref.A + ref.B + ref.C).toBeCloseTo(180, 10)
    expect(ref.A).toBeCloseTo(48.1897, 3)
  })
  it.each([
    ['a,b,C', (r) => ({ a: r.a, b: r.b, C: r.C })],
    ['b,c,A', (r) => ({ b: r.b, c: r.c, A: r.A })],
    ['a,c,B', (r) => ({ a: r.a, c: r.c, B: r.B })],
    ['a,A,B', (r) => ({ a: r.a, A: r.A, B: r.B })],
    ['c,A,B', (r) => ({ c: r.c, A: r.A, B: r.B })],
    ['b,A,C', (r) => ({ b: r.b, A: r.A, C: r.C })],
  ])('%s', (_n, f) => close(gen(f(ref)).solutions[0], ref))

  it.each([
    ['a,b,A', { a: 7, b: 8 }, 'A'],
    ['a,b,B', { a: 7, b: 8 }, 'B'],
    ['b,c,B', { b: 8, c: 9 }, 'B'],
    ['b,c,C', { b: 8, c: 9 }, 'C'],
    ['a,c,A', { a: 7, c: 9 }, 'A'],
    ['a,c,C', { a: 7, c: 9 }, 'C'],
  ])('CCA %s : une des solutions est le triangle de référence', (_n, sides, ang) => {
    const res = gen({ ...sides, [ang]: ref[ang] })
    expect(res.solutions.length).toBeGreaterThanOrEqual(1)
    const found = res.solutions.some((s) => Math.abs(s.a - 7) < 1e-6 && Math.abs(s.b - 8) < 1e-6 && Math.abs(s.c - 9) < 1e-6)
    expect(found).toBe(true)
    for (const s of res.solutions) expect(s.A + s.B + s.C).toBeCloseTo(180, 9)
  })

  it('cas ambigu Δ² : 2 solutions', () => {
    const res = gen({ a: 6, b: 8, A: 35 })
    expect(res.solutions).toHaveLength(2)
    expect(res.solutions[0].B).toBeCloseTo(180 - res.solutions[1].B, 9)
  })
  it('cas limite : triangle rectangle unique', () => {
    const res = gen({ a: 4, b: 8, A: 30 })
    expect(res.solutions).toHaveLength(1)
    expect(res.solutions[0].B).toBeCloseTo(90, 4)
  })
  it('CCA impossible', () => expect(gen({ a: 3, b: 8, A: 30 }).error).toBeTruthy())
  it('triangle très obtus (C = 179,9°)', () => {
    const s = gen({ a: 10, b: 10, C: 179.9 }).solutions[0]
    expect(s.c).toBeCloseTo(20 * Math.sin((179.9 * Math.PI) / 360), 9)
    expect(s.A).toBeCloseTo(0.05, 9)
  })
  it('triangle en aiguille (C = 0,0001°) reste précis', () => {
    const s = gen({ a: 1000, b: 1000, C: 0.0001 }).solutions[0]
    expect(s.c).toBeCloseTo(2000 * Math.sin((0.0001 * Math.PI) / 360), 9)
    expect(s.A).toBeCloseTo(89.99995, 6)
  })
  it('CCC dégénéré refusé', () => expect(gen({ a: 1, b: 2, c: 3 }).error).toBeTruthy())
  it('angles > 180 refusés', () => expect(gen({ a: 1, A: 100, B: 80 }).error).toBeTruthy())
})

describe('élévations', () => {
  it('descente 2 % sur 25 m depuis 100', () => {
    const r = solveElevationTarget({ startElevM: 100, distM: 25, tanSlope: 0.02, direction: -1 })
    expect(r.endElevM).toBeCloseTo(99.5, 12)
  })
  it('élévations négatives', () => {
    const r = solveElevationSlope({ startElevM: -1.25, endElevM: -0.75, distM: 50 })
    expect(r.deltaH).toBeCloseTo(0.5)
    expect(r.slopes.pct).toBeCloseTo(1)
  })
  it('plat', () => expect(solveElevationSlope({ startElevM: 5, endElevM: 5, distM: 10 }).slopes).toBeNull())
  it('pente invalide -> message clair', () =>
    expect(solveElevationTarget({ startElevM: 0, distM: 1, tanSlope: NaN }).error).toMatch(/Pente invalide/))
})

describe('champs : changement d\'unité sans perte', () => {
  const ctx = { sideUnits: { a: 'pi', b: 'm', c: 'm' }, angleUnit: 'deg', ratioMode: 'HV', dropUnit: 'mm/m', fracDenom: 16, precision: 2 }
  it('12 pi -> m garde la valeur exacte', () => {
    const v = parseField('a', '12', ctx).value
    const ctx2 = { ...ctx, sideUnits: { ...ctx.sideUnits, a: 'm' } }
    expect(formatField('a', v, ctx2)).toBe('3,6576')
    expect(parseField('a', '3,6576', ctx2).value).toBeCloseTo(v, 12)
  })
  it('chute mm/m -> cm/m', () => {
    const v = parseField('slopeDrop', '20', ctx).value
    expect(formatField('slopeDrop', v, { ...ctx, dropUnit: 'cm/m' })).toBe('2')
  })
  it('ratio H:V -> V:H', () => {
    const v = parseField('slopeRatio', '2:1', ctx).value
    expect(formatField('slopeRatio', v, { ...ctx, ratioMode: 'VH' })).toBe('1 : 2')
  })
  it('angle deg -> grad', () => {
    const v = parseField('A', '30', ctx).value
    expect(formatField('A', v, { ...ctx, angleUnit: 'grad' })).toBe('33,3333')
  })
})
