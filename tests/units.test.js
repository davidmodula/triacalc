import { describe, it, expect } from 'vitest'
import {
  parseFeetInchesToMeters,
  formatMetersToFeetInches,
  parseSimpleOrFraction,
  parseAngleToDeg,
  formatDegToDMS,
  parseRatioToTan,
  formatRatioFromTan,
  formatNumber,
  formatSig,
  parseLengthToMeters,
  angleToSlopes,
} from '../src/utils/units'

const inches = (raw) => {
  const m = parseFeetInchesToMeters(raw)
  return Number.isFinite(m) ? Math.round((m / 0.0254) * 1e6) / 1e6 : NaN
}

describe('pi-po : parsing', () => {
  it.each([
    [`14' 6 3/8"`, 174.375],
    [`14'6 3/8`, 174.375],
    [`14'-6"`, 174],
    [`14'-6 3/8"`, 174.375],
    [`14' - 6"`, 174],
    [`14'-6-3/8"`, 174.375],
    [`14'`, 168],
    [`14' 0"`, 168],
    [`3/4"`, 0.75],
    [`3/4`, 0.75],
    [`6 3/8`, 6.375],
    [`6-3/8`, 6.375],
    [`6 3/8"`, 6.375],
    [`14 6`, 174],
    [`14 6 3/8`, 174.375],
    [`14''`, 14],
    [`14’ 6”`, 174],
    [`14‘ 6“`, 174],
    [`14′ 6″`, 174],
    [`-1' 6"`, -18],
    [`14,5`, 174],
    [`14.5`, 174],
    [`0 6`, 6],
    [`8,5"`, 8.5],
  ])('%s -> %s po', (raw, expected) => {
    expect(inches(raw)).toBeCloseTo(expected, 6)
  })

  it.each([`1 250`, `14 18`, `14 6 9/8`, `14'--6"`, `14' 6" 3`, `abc`, `14'6'`, ''])(
    '%s est refusé (erreur visible plutôt que valeur fausse)',
    (raw) => {
      expect(inches(raw)).toBeNaN()
    }
  )
})

describe('pi-po : formatage et arrondis', () => {
  const fmt = (inch, d = 16) => formatMetersToFeetInches(inch * 0.0254, d)
  it('arrondit 11 31/32" à 1\' 0"', () => expect(fmt(11 + 31 / 32)).toBe(`1' 0"`))
  it('garde 11 15/16"', () => expect(fmt(11 + 15 / 16)).toBe(`11 15/16"`))
  it('23,999" -> 2\' 0"', () => expect(fmt(23.999)).toBe(`2' 0"`))
  it('14\' 0 3/8"', () => expect(fmt(168.375)).toBe(`14' 0 3/8"`))
  it('simplifie les fractions', () => expect(fmt(6.5, 32)).toBe(`6 1/2"`))
  it('pas de « -0" »', () => expect(fmt(-0.01)).toBe(`0"`))
  it('négatif', () => expect(fmt(-18)).toBe(`-1' 6"`))
  it('aller-retour exact au 1/16', () => {
    for (let t = 0; t < 16 * 12 * 30; t += 7) {
      const raw = fmt(t / 16)
      expect(inches(raw)).toBeCloseTo(t / 16, 6)
    }
  })
})

describe('nombres', () => {
  it('virgule et point', () => {
    expect(parseSimpleOrFraction('0,5')).toBe(0.5)
    expect(parseSimpleOrFraction('0.5')).toBe(0.5)
  })
  it('milliers avec espace', () => expect(parseSimpleOrFraction('1 250,5')).toBe(1250.5))
  it('fractions', () => {
    expect(parseSimpleOrFraction('-3/8')).toBe(-0.375)
    expect(parseSimpleOrFraction('-0 3/8')).toBe(-0.375)
    expect(parseSimpleOrFraction('1/0')).toBeNaN()
  })
  it('refuse le texte parasite', () => expect(parseSimpleOrFraction('12abc')).toBeNaN())
  it('pas de -0 en mode fixe', () => expect(formatNumber(-0.0001, 3, { fixed: true })).toBe('0,000'))
  it('chiffres significatifs', () => {
    expect(formatSig(0.017455, 2)).toBe('0,0175')
    expect(formatSig(0.06, 2)).toBe('0,06')
    expect(formatSig(0.0603, 2)).toBe('0,0603')
    expect(formatSig(5729.578, 2)).toBe('5729,58')
  })
  it('unités métriques', () => {
    expect(parseLengthToMeters('250', 'cm')).toBeCloseTo(2.5)
    expect(parseLengthToMeters('12', 'pi')).toBeCloseTo(3.6576)
  })
})

describe('angles', () => {
  it('DMS', () => expect(parseAngleToDeg(`6° 07' 12"`, 'deg')).toBeCloseTo(6.12, 9))
  it('DMS avec guillemets typographiques', () => expect(parseAngleToDeg(`6° 07’ 12”`, 'deg')).toBeCloseTo(6.12, 9))
  it('DMS espacé', () => expect(parseAngleToDeg('6 7 12', 'dms')).toBeCloseTo(6.12, 9))
  it('refuse minutes >= 60', () => expect(parseAngleToDeg(`6° 75'`, 'deg')).toBeNaN())
  it('refuse secondes >= 60', () => expect(parseAngleToDeg(`6° 10' 60"`, 'dms')).toBeNaN())
  it('grades et radians', () => {
    expect(parseAngleToDeg('100', 'grad')).toBeCloseTo(90)
    expect(parseAngleToDeg(String(Math.PI / 4), 'rad')).toBeCloseTo(45)
  })
  it('report des secondes', () => expect(formatDegToDMS(6.99999999)).toBe(`7° 00' 00"`))
})

describe('pentes', () => {
  it('ratio H:V et V:H', () => {
    expect(parseRatioToTan('2:1', 'HV')).toBe(0.5)
    expect(parseRatioToTan('1:10', 'VH')).toBe(0.1)
    expect(parseRatioToTan('9,33', 'HV')).toBeCloseTo(1 / 9.33)
    expect(parseRatioToTan('10', 'VH')).toBeCloseTo(0.1)
  })
  it('ratio raide garde sa précision (89°)', () => {
    expect(formatRatioFromTan(Math.tan((89 * Math.PI) / 180), 'HV', 2)).toBe('0,0175 : 1')
  })
  it('pente faible 0,5 %', () => {
    const s = angleToSlopes((Math.atan(0.005) * 180) / Math.PI)
    expect(s.pct).toBeCloseTo(0.5, 9)
    expect(s.pitch12).toBeCloseTo(0.06, 9)
    expect(s.dropMMM).toBeCloseTo(5, 9)
    expect(formatRatioFromTan(s.tan, 'HV', 2)).toBe('200 : 1')
  })
  it('facteur de pente 4/12', () => {
    const s = angleToSlopes((Math.atan(4 / 12) * 180) / Math.PI)
    expect(s.slopeFactor).toBeCloseTo(Math.sqrt(1 + (4 / 12) ** 2), 12)
  })
})
